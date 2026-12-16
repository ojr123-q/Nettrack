/**
 * MONTHLY SOCIAL CONTENT IDEAS (Phase 4, Pro plan)
 *
 * Each month (from 8am on the 1st, or when a client moves to Pro), every
 * active Pro client gets 5 ideas: what to film, a hook, a caption and
 * hashtags, written in their voice. They're emailed once and shown on the
 * Ideas page, where they can ask for a fresh set (up to 3 times a month).
 *
 * How it runs without ever timing out:
 *   1. requestIdeas() hands the job to Anthropic's batch service (half price)
 *      and saves the job id. That takes a second.
 *   2. collectIdeas(), on every scheduler run, checks for finished jobs,
 *      saves the ideas and emails the supplier.
 * The content_ideas row (one per client per month) is the "lock": a client
 * never has two jobs running, and nobody gets the email twice.
 */
import "server-only";
import { anthropic } from "./ai/claude";
import { contentPlanRequest, mockPlan, parsePlanText } from "./ai/content-ideas";
import { contentIdeasEmail } from "./email/templates";
import { sendEmail } from "./email/send";
import { env } from "./env";
import { audit, errorText, logEvent } from "./log";
import { isPro } from "./plans";
import { isWithinSendingHours, monthKey, monthName, parseMonth, thisMonth, type Month } from "./schedule";
import { adminDb } from "./supabase/admin";
import type { Client, ContentIdeasRow, ContentPlan } from "./types";

/** How many sets a supplier can ask for in one month (AI costs money). You (admin) aren't limited. */
export const SUPPLIER_GENERATIONS_PER_MONTH = 3;
const MAX_AUTO_ATTEMPTS = 3;
const RETRY_AFTER_MINUTES = 15;
/** Anthropic finishes every batch within 24 hours; after this we give up and try again. */
const GIVE_UP_AFTER_HOURS = 25;

async function getRow(clientId: string, month: Month): Promise<ContentIdeasRow | null> {
  const { data } = await adminDb().from("content_ideas").select("*")
    .eq("client_id", clientId).eq("month", monthKey(month)).maybeSingle();
  return (data as ContentIdeasRow) ?? null;
}

/**
 * Start writing ideas for one client and month.
 * `manual` = someone pressed the button (otherwise it's the monthly run).
 */
export async function requestIdeas(client: Client, month: Month, opts: { actor: string; manual: boolean }): Promise<string> {
  if (!isPro(client)) return "Content ideas are part of the Pro plan.";
  const db = adminDb();
  const key = monthKey(month);

  // 1. Take the lock: create the month's row, or switch an existing one to "generating".
  let row = await getRow(client.id, month);
  if (!row) {
    const { data, error } = await db.from("content_ideas")
      .insert({ client_id: client.id, month: key, status: "generating" }).select("*").single();
    if (error?.code === "23505") return "Ideas are already being written.";
    if (error || !data) throw new Error(`Could not start: ${error?.message}`);
    row = data as ContentIdeasRow;
  } else {
    if (row.status === "generating") return "Ideas are already being written. They'll appear here in a few minutes.";
    if (!opts.manual && row.status === "ready") return "Already done this month.";
    const { data } = await db.from("content_ideas")
      .update({ status: "generating", batch_id: null, error: null })
      .eq("client_id", client.id).eq("month", key).eq("status", row.status).eq("updated_at", row.updated_at)
      .select("*").maybeSingle();
    if (!data) return "Ideas are already being written.";
    row = data as ContentIdeasRow;
  }

  // 2. Hand the job over.
  try {
    if (env.aiMock) {
      await finish(client, month, row, mockPlan(client, month));
      return "New ideas are ready.";
    }
    const batch = await anthropic().messages.batches.create({
      requests: [{ custom_id: `${client.id}_${key}`, params: contentPlanRequest(client, month) }],
    });
    await db.from("content_ideas").update({ batch_id: batch.id }).eq("client_id", client.id).eq("month", key);
    await audit({ clientId: client.id, actor: opts.actor, action: "ideas.requested", details: { month: key } });
    return "Writing your ideas now. They usually appear here within a few minutes (we'll email them too).";
  } catch (e) {
    await markFailed(client.id, month, row, errorText(e));
    throw e;
  }
}

/** Save a finished plan, and email it the first time this month. */
async function finish(client: Client, month: Month, row: ContentIdeasRow, plan: ContentPlan) {
  const db = adminDb();
  const key = monthKey(month);
  const { error } = await db.from("content_ideas").update({
    status: "ready", ideas: plan, generations: row.generations + 1, batch_id: null, error: null, attempts: 0,
  }).eq("client_id", client.id).eq("month", key);
  if (error) throw new Error(`Could not save the ideas: ${error.message}`);
  await audit({ clientId: client.id, actor: "system", action: "ideas.ready", details: { month: key, count: plan.ideas.length } });

  if (!row.emailed_at) {
    try {
      const email = contentIdeasEmail(client, monthName(month), plan, `${env.appUrl}/ideas`);
      await sendEmail({ to: client.contact_email, fromName: "Nettrack", fromLocalPart: "ideas", ...email });
      await db.from("content_ideas").update({ emailed_at: new Date().toISOString() }).eq("client_id", client.id).eq("month", key);
    } catch (e) {
      // The ideas are saved and on the Ideas page, so this isn't fatal.
      await logEvent("warning", "ideas", `Could not email ${client.business_name} their content ideas: ${errorText(e)}`, {}, client.id);
    }
  }
}

async function markFailed(clientId: string, month: Month, row: ContentIdeasRow, reason: string) {
  const attempts = row.attempts + 1;
  await adminDb().from("content_ideas").update({ status: "failed", batch_id: null, error: reason, attempts })
    .eq("client_id", clientId).eq("month", monthKey(month));
  await logEvent(attempts >= MAX_AUTO_ATTEMPTS ? "error" : "warning", "ideas",
    `Content ideas failed (try ${attempts}): ${reason}`, { month: monthKey(month) }, clientId);
}

/** Check on jobs that are being written; save any that have finished. */
export async function collectIdeas(): Promise<number> {
  const db = adminDb();
  const { data } = await db.from("content_ideas").select("*").eq("status", "generating").limit(20);
  let done = 0;
  for (const row of (data ?? []) as ContentIdeasRow[]) {
    const month = parseMonth(row.month);
    if (!month) continue;
    const ageHours = (Date.now() - new Date(row.updated_at).getTime()) / 3_600_000;
    try {
      if (!row.batch_id) {
        // Crashed between taking the lock and handing the job over.
        if (ageHours * 60 > RETRY_AFTER_MINUTES) await markFailed(row.client_id, month, row, "Interrupted before the job started");
        continue;
      }
      const batch = await anthropic().messages.batches.retrieve(row.batch_id);
      if (batch.processing_status !== "ended") {
        if (ageHours > GIVE_UP_AFTER_HOURS) await markFailed(row.client_id, month, row, "The AI job took too long");
        continue;
      }
      let plan: ContentPlan | null = null;
      let problem = "No result came back";
      for await (const result of await anthropic().messages.batches.results(row.batch_id)) {
        if (result.result.type === "succeeded") {
          const msg = result.result.message;
          if (msg.stop_reason === "refusal") { problem = "The AI declined to write ideas"; continue; }
          const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
          try { plan = parsePlanText(text); } catch (e) { problem = errorText(e); }
        } else {
          problem = `The AI job ${result.result.type}`;
        }
      }
      const { data: client } = await db.from("clients").select("*").eq("id", row.client_id).single();
      if (!client) continue;
      if (plan) {
        await finish(client as Client, month, row, plan);
        done++;
      } else {
        await markFailed(row.client_id, month, row, problem);
      }
    } catch (e) {
      await logEvent("warning", "ideas", `Couldn't check a content ideas job: ${errorText(e)}`, {}, row.client_id);
    }
  }
  return done;
}

/** The monthly run: collect finished jobs, then start any that are due. */
export async function runMonthlyIdeas(opts: { limit?: number } = {}) {
  const collected = await collectIdeas();
  // Start new ones in the daytime only, so the email arrives at a sensible hour.
  if (!isWithinSendingHours(new Date())) return { collected, started: 0 };
  const db = adminDb();
  const month = thisMonth();
  const [{ data: clients }, { data: rows }] = await Promise.all([
    db.from("clients").select("*").eq("plan", "pro").eq("automations_paused", false),
    db.from("content_ideas").select("*").eq("month", monthKey(month)),
  ]);
  const byClient = new Map(((rows ?? []) as ContentIdeasRow[]).map((r) => [r.client_id, r]));
  let started = 0;
  for (const c of (clients ?? []) as Client[]) {
    if (started >= (opts.limit ?? 5)) break;
    const row = byClient.get(c.id);
    const due = !row || (row.status === "failed" && row.attempts < MAX_AUTO_ATTEMPTS &&
      Date.now() - new Date(row.updated_at).getTime() > RETRY_AFTER_MINUTES * 60_000);
    if (!due) continue;
    try {
      await requestIdeas(c, month, { actor: "system", manual: false });
      started++;
    } catch {
      // already logged by requestIdeas
    }
  }
  return { collected, started };
}
