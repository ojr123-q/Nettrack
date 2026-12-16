/**
 * REVIEW REQUESTS (Phase 2)
 *
 * How it works, in plain English:
 *   1. planReviewRequests(): every minute we look for booked couples whose
 *      wedding was at least 7 days ago (the client can change the 7) and who
 *      haven't been asked yet. Each one gets a "scheduled" review request.
 *   2. processDueReviews(): sends the email, between 8am and 8pm UK time only.
 *   3. If they haven't clicked the review link 7 days later, ONE reminder goes.
 *      After that we never ask again.
 *   4. recordReviewClick(): the review link goes through our site first
 *      (/rv/<code>), so we can count the click, then on to Google.
 *
 * PECR: only booked couples (past customers) are ever asked, every email has
 * an unsubscribe link, and unsubscribes are respected permanently.
 */
import "server-only";
import { countSentToday, getClient, getEnquiry, isSuppressed } from "./engine";
import { reviewRequestEmail } from "./email/templates";
import { sendEmail } from "./email/send";
import { env } from "./env";
import { audit, errorText, logEvent } from "./log";
import { isWithinSendingHours, nextSendingTime, REVIEW_REMINDER_DAYS, tomorrowMorning } from "./schedule";
import { adminDb } from "./supabase/admin";
import { unsubscribeToken } from "./tokens";
import type { ReviewRequest } from "./types";

const MAX_ATTEMPTS = 3;
const DAY_MS = 24 * 3600 * 1000;
/** Only ask couples whose wedding was within the last year (avoids surprising very old customers). */
const MAX_WEDDING_AGE_DAYS = 365;

// ---------------------------------------------------------------------------
// 1. Find couples who are due a review request
// ---------------------------------------------------------------------------
export async function planReviewRequests(): Promise<number> {
  const db = adminDb();
  const { data, error } = await db.rpc("review_candidates", { max_age_days: MAX_WEDDING_AGE_DAYS, max_rows: 50 });
  if (error) throw new Error(`Could not look for review requests: ${error.message}`);
  const rows = (data ?? []) as { enquiry_id: string; client_id: string; email: string }[];
  let created = 0;
  for (const r of rows) {
    const { error: insErr } = await db.from("review_requests").insert({
      client_id: r.client_id,
      enquiry_id: r.enquiry_id,
      to_email: r.email.toLowerCase(),
      status: "scheduled",
      // Within sending hours, with a few minutes' spread so they don't all go at once.
      next_action_at: nextSendingTime(new Date(), 10 + (created % 30)).toISOString(),
    });
    // 23505 = it already exists (another run got there first) – that's fine.
    if (insErr && insErr.code !== "23505") throw new Error(`Could not create a review request: ${insErr.message}`);
    if (!insErr) {
      created++;
      await audit({ clientId: r.client_id, enquiryId: r.enquiry_id, actor: "system", action: "review.scheduled" });
    }
  }
  return created;
}

// ---------------------------------------------------------------------------
// 2. Send whatever is due
// ---------------------------------------------------------------------------
export async function processDueReviews(opts: { limit?: number; deadline?: number } = {}) {
  const { data, error } = await adminDb()
    .from("review_requests")
    .select("*")
    .in("status", ["scheduled", "sent"])
    .lte("next_action_at", new Date().toISOString())
    .order("next_action_at", { ascending: true })
    .limit(opts.limit ?? 20);
  if (error) throw new Error(`Could not load due review requests: ${error.message}`);
  const results: { reviewId: string; outcome: string }[] = [];
  for (const r of (data ?? []) as ReviewRequest[]) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    results.push({ reviewId: r.id, outcome: await processReview(r) });
  }
  return results;
}

async function update(id: string, patch: Partial<ReviewRequest>) {
  const { error } = await adminDb().from("review_requests").update(patch).eq("id", id);
  if (error) throw new Error(`Could not update review request: ${error.message}`);
}

export async function processReview(r: ReviewRequest): Promise<string> {
  const db = adminDb();
  // "Claim" it for 10 minutes so two runs at once can't both send it.
  // If this run crashes, the claim simply runs out and it's tried again.
  const { data: claimed } = await db
    .from("review_requests")
    .update({ next_action_at: new Date(Date.now() + 10 * 60 * 1000).toISOString() })
    .eq("id", r.id).eq("status", r.status).eq("next_action_at", r.next_action_at!)
    .select("id").maybeSingle();
  if (!claimed) return "skipped (already being handled)";

  const reminder = r.status === "sent";
  try {
    const [client, enquiry] = await Promise.all([getClient(r.client_id), getEnquiry(r.enquiry_id)]);
    const cancel = async (reason: string) => {
      await update(r.id, { status: "cancelled", next_action_at: null, error: reason });
      await audit({ clientId: r.client_id, enquiryId: r.enquiry_id, actor: "system", action: "review.cancelled", details: { reason } });
      return `cancelled: ${reason}`;
    };
    // After a reminder-less first send, "cancel" would hide that it was sent: just stop instead.
    const stop = async (reason: string) => {
      if (!reminder) return cancel(reason);
      await update(r.id, { next_action_at: null, error: `No reminder: ${reason}` });
      return `no reminder: ${reason}`;
    };

    if (client.automations_paused) return stop("Automations are paused for this client");
    if (!client.google_review_link) return stop("The client has no review link");
    if (enquiry.status !== "booked") return stop("The couple is no longer marked as booked");
    if (await isSuppressed(client.id, r.to_email)) return stop("The couple unsubscribed");

    // Timing rules: sending hours, and the per-couple daily limit.
    const now = new Date();
    if (!isWithinSendingHours(now)) {
      const later = nextSendingTime(now, 12);
      await update(r.id, { next_action_at: later.toISOString() });
      return `moved to sending hours (${later.toISOString()})`;
    }
    if ((await countSentToday(r.to_email)) >= env.maxEmailsPerCouplePerDay) {
      await update(r.id, { next_action_at: tomorrowMorning(now).toISOString() });
      return "daily limit reached, moved to tomorrow";
    }

    const email = reviewRequestEmail({
      client,
      enquiry,
      reviewUrl: `${env.appUrl}/rv/${r.click_token}`,
      unsubscribeUrl: `${env.appUrl}/u/${unsubscribeToken(client.id, r.to_email, env.appSecret)}`,
      reminder,
    });
    const result = await sendEmail({
      to: r.to_email,
      fromName: `${client.sign_off_name} – ${client.business_name}`,
      fromLocalPart: client.slug,
      replyTo: client.contact_email, // a reply to a thank-you email should go straight to the supplier
      headers: {
        "List-Unsubscribe": `<${env.appUrl}/api/unsubscribe/${unsubscribeToken(client.id, r.to_email, env.appSecret)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      ...email,
    });

    const sentAt = new Date();
    if (reminder) {
      await update(r.id, { status: "reminded", reminder_sent_at: sentAt.toISOString(), next_action_at: null, error: null, attempts: 0 });
    } else {
      await update(r.id, {
        status: "sent",
        sent_at: sentAt.toISOString(),
        next_action_at: new Date(sentAt.getTime() + REVIEW_REMINDER_DAYS * DAY_MS).toISOString(),
        error: null,
        attempts: 0,
      });
    }
    await audit({
      clientId: client.id, enquiryId: enquiry.id, actor: "system",
      action: reminder ? "review.reminder_sent" : "review.sent",
      details: { review_id: r.id, to: result.deliveredTo, test_mode: env.testMode, dry_run: result.dryRun },
    });
    return reminder ? "review reminder sent" : "review request sent";
  } catch (e) {
    const attempts = r.attempts + 1;
    const giveUp = attempts >= MAX_ATTEMPTS;
    await update(r.id, {
      attempts,
      error: errorText(e),
      // A failed first email = failed. A failed reminder = just no reminder (the first one did go).
      status: giveUp && !reminder ? "failed" : r.status,
      next_action_at: giveUp ? null : new Date(Date.now() + attempts * 5 * 60 * 1000).toISOString(),
    }).catch(() => {});
    await logEvent(
      giveUp ? "error" : "warning",
      "review",
      giveUp ? `Gave up on a review email after ${attempts} tries: ${errorText(e)}` : `Problem sending a review email, will retry: ${errorText(e)}`,
      { review_id: r.id, enquiry_id: r.enquiry_id },
      r.client_id,
    );
    return `error: ${errorText(e)}`;
  }
}

// ---------------------------------------------------------------------------
// 3. Clicks and cancelling
// ---------------------------------------------------------------------------

/** Look up where a review link should go (without counting a click). */
export async function reviewLinkTarget(clickToken: string): Promise<string | null> {
  if (!/^[a-f0-9]{32}$/.test(clickToken)) return null;
  const db = adminDb();
  const { data: r } = await db.from("review_requests").select("client_id").eq("click_token", clickToken).maybeSingle();
  if (!r) return null;
  const { data: c } = await db.from("clients").select("google_review_link").eq("id", r.client_id).maybeSingle();
  return (c?.google_review_link as string | null) ?? null;
}

/** The couple clicked "Leave a review": count it and cancel the reminder. */
export async function recordReviewClick(clickToken: string): Promise<boolean> {
  if (!/^[a-f0-9]{32}$/.test(clickToken)) return false;
  const db = adminDb();
  const { data: r } = await db.from("review_requests").select("*").eq("click_token", clickToken).maybeSingle();
  if (!r) return false;
  const review = r as ReviewRequest;
  const first = !review.clicked_at;
  await update(review.id, {
    click_count: review.click_count + 1,
    clicked_at: review.clicked_at ?? new Date().toISOString(),
    // A click means no reminder is needed.
    ...(review.status === "sent" || review.status === "reminded" ? { status: "clicked" as const, next_action_at: null } : {}),
  });
  if (first) await audit({ clientId: review.client_id, enquiryId: review.enquiry_id, actor: "couple", action: "review.clicked" });
  return true;
}

/** Supplier or admin chose "Don't ask this couple for a review". The CALLER checks permission. */
export async function cancelReviewRequest(reviewId: string, actor: string) {
  const { data, error } = await adminDb()
    .from("review_requests")
    .update({ status: "cancelled", next_action_at: null, error: "Cancelled by hand" })
    .eq("id", reviewId).eq("status", "scheduled")
    .select("client_id, enquiry_id").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This review request has already been sent or cancelled.");
  await audit({ clientId: data.client_id, enquiryId: data.enquiry_id, actor, action: "review.cancelled", details: { by_hand: true } });
}

/** Stop the reminder for one that's already been sent. The CALLER checks permission. */
export async function stopReviewReminder(reviewId: string, actor: string) {
  const { data, error } = await adminDb()
    .from("review_requests")
    .update({ next_action_at: null, error: "Reminder stopped by hand" })
    .eq("id", reviewId).eq("status", "sent")
    .select("client_id, enquiry_id").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("There's no reminder waiting for this couple.");
  await audit({ clientId: data.client_id, enquiryId: data.enquiry_id, actor, action: "review.reminder_stopped" });
}
