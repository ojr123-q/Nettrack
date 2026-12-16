/**
 * MONTHLY REPORTS (Phase 2)
 *
 * On the 1st of every month (from 9am UK time) each active client is emailed
 * a summary of the month before: enquiries, reply time (before vs after
 * Nettrack), follow-ups, bookings, booked £ and review requests.
 *
 * The monthly_reports table remembers which reports went out, so nobody gets
 * the same month twice, and a missed run (e.g. the site was down) catches up
 * on the next one. You can also view or re-send any month from the Reports page.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { monthlyReportEmail } from "./email/templates";
import { sendEmail } from "./email/send";
import { env } from "./env";
import { audit, errorText, logEvent } from "./log";
import { buildReport, type MonthlyReport, type ReviewRow } from "./report-stats";
import { monthBounds, monthKey, previousMonth, reportsAreDue, type Month } from "./schedule";
import type { StatRow } from "./stats";
import { adminDb } from "./supabase/admin";
import type { Client } from "./types";

const MAX_ATTEMPTS = 3;

/**
 * Work out one client's report for one month.
 * `db` can be the logged-in person's client (pages: Row Level Security applies)
 * or the admin client (the scheduler).
 */
export async function loadReport(
  db: SupabaseClient,
  client: Pick<Client, "id" | "baseline_reply_hours">,
  month: Month,
): Promise<MonthlyReport> {
  const { start, end } = monthBounds(month);
  const from = start.toISOString();
  const to = end.toISOString();
  // Quoted versions for the "or" filter below (the dots and colons in times need quoting).
  const qf = `"${from}"`;
  const qt = `"${to}"`;
  const [enq, booked, followUps, replied, reviews, calls, texts] = await Promise.all([
    db.from("enquiries").select("client_id, received_at, first_reply_at, status, value_pence")
      .eq("client_id", client.id).neq("consent_basis", "past_customer").gte("received_at", from).lt("received_at", to),
    db.from("enquiries").select("value_pence")
      .eq("client_id", client.id).eq("status", "booked").neq("consent_basis", "past_customer").gte("status_changed_at", from).lt("status_changed_at", to),
    db.from("messages").select("id", { count: "exact", head: true })
      .eq("client_id", client.id).in("kind", ["follow_up", "closing"]).eq("status", "sent")
      .gte("sent_at", from).lt("sent_at", to),
    db.from("enquiries").select("id", { count: "exact", head: true })
      .eq("client_id", client.id).gte("couple_replied_at", from).lt("couple_replied_at", to),
    // Any review request with a send, reminder or click in the month.
    db.from("review_requests").select("sent_at, reminder_sent_at, clicked_at")
      .eq("client_id", client.id)
      .or(
        `and(sent_at.gte.${qf},sent_at.lt.${qt}),` +
        `and(reminder_sent_at.gte.${qf},reminder_sent_at.lt.${qt}),` +
        `and(clicked_at.gte.${qf},clicked_at.lt.${qt})`,
      ),
    // Phase 4: missed calls and texts
    db.from("missed_calls").select("texted_back").eq("client_id", client.id).gte("created_at", from).lt("created_at", to),
    db.from("texts").select("id", { count: "exact", head: true })
      .eq("client_id", client.id).eq("direction", "outbound").eq("status", "sent").gte("sent_at", from).lt("sent_at", to),
  ]);
  for (const res of [enq, booked, followUps, replied, reviews, calls, texts]) {
    if (res.error) throw new Error(`Could not load report figures: ${res.error.message}`);
  }
  return buildReport(
    {
      month,
      enquiries: (enq.data ?? []) as StatRow[],
      bookings: (booked.data ?? []) as { value_pence: number | null }[],
      followUpsSent: followUps.count ?? 0,
      couplesReplied: replied.count ?? 0,
      reviews: (reviews.data ?? []) as ReviewRow[],
      baselineReplyHours: client.baseline_reply_hours,
      missedCalls: calls.data?.length ?? 0,
      missedCallsTextedBack: (calls.data ?? []).filter((c) => c.texted_back).length,
      textsSent: texts.count ?? 0,
    },
    { start, end },
  );
}

/** Build and email one client's report. Used by the scheduler and the "Send now" button. */
export async function sendMonthlyReport(client: Client, month: Month, actor: string): Promise<MonthlyReport> {
  const report = await loadReport(adminDb(), client, month);
  const email = monthlyReportEmail(client, report, `${env.appUrl}/reports?month=${report.month.slice(0, 7)}`);
  const result = await sendEmail({ to: client.contact_email, fromName: "Nettrack", fromLocalPart: "reports", ...email });
  const { error } = await adminDb().from("monthly_reports").upsert(
    {
      client_id: client.id,
      month: monthKey(month),
      status: "sent",
      stats: report,
      sent_to: client.contact_email,
      sent_at: new Date().toISOString(),
      error: null,
    },
    { onConflict: "client_id,month" },
  );
  if (error) throw new Error(`Report sent, but could not record it: ${error.message}`);
  await audit({
    clientId: client.id, actor, action: "report.sent",
    details: { month: report.month, to: result.deliveredTo, test_mode: env.testMode, dry_run: result.dryRun },
  });
  return report;
}

/**
 * Called by the scheduler every minute. Does nothing until 9am on the 1st;
 * after that, sends last month's report to every client who hasn't had it.
 */
export async function runMonthlyReports(opts: { now?: Date; deadline?: number; limit?: number } = {}) {
  const now = opts.now ?? new Date();
  if (!reportsAreDue(now)) return [];
  const month = previousMonth(now);
  const key = monthKey(month);
  const { end } = monthBounds(month);
  const db = adminDb();

  // Clients that existed during that month and aren't paused.
  const { data: clients, error } = await db
    .from("clients").select("*").eq("automations_paused", false).lt("created_at", end.toISOString());
  if (error) throw new Error(`Could not load clients for reports: ${error.message}`);
  const { data: done } = await db.from("monthly_reports").select("client_id, status, attempts, updated_at").eq("month", key);
  const doneBy = new Map((done ?? []).map((d) => [d.client_id as string, d]));
  const retryAfter = Date.now() - 15 * 60 * 1000;

  const results: { clientId: string; outcome: string }[] = [];
  for (const client of (clients ?? []) as Client[]) {
    if (results.length >= (opts.limit ?? 10)) break;
    if (opts.deadline && Date.now() > opts.deadline) break;
    const prev = doneBy.get(client.id);
    if (prev) {
      // Already sent, or being sent: skip. Failed: retry up to 3 times, 15 minutes apart.
      const canRetry = prev.status === "failed" && prev.attempts < MAX_ATTEMPTS && new Date(prev.updated_at).getTime() < retryAfter;
      const staleSending = prev.status === "sending" && new Date(prev.updated_at).getTime() < retryAfter;
      if (!canRetry && !staleSending) continue;
    }

    // Claim it (the primary key stops two runs sending the same report).
    const attempts = (prev?.attempts ?? 0) + 1;
    const claim = prev
      ? await db.from("monthly_reports").update({ status: "sending", attempts })
          .eq("client_id", client.id).eq("month", key).eq("status", prev.status).select("client_id").maybeSingle()
      : await db.from("monthly_reports").insert({ client_id: client.id, month: key, status: "sending", attempts })
          .select("client_id").maybeSingle();
    if (claim.error || !claim.data) continue; // someone else has it

    try {
      await sendMonthlyReport(client, month, "system");
      results.push({ clientId: client.id, outcome: "report sent" });
    } catch (e) {
      await db.from("monthly_reports").update({ status: "failed", error: errorText(e) })
        .eq("client_id", client.id).eq("month", key);
      await logEvent(
        attempts >= MAX_ATTEMPTS ? "error" : "warning", "report",
        `Monthly report for ${client.business_name} failed (try ${attempts} of ${MAX_ATTEMPTS}): ${errorText(e)}`,
        { month: key }, client.id,
      );
      results.push({ clientId: client.id, outcome: `error: ${errorText(e)}` });
    }
  }
  return results;
}
