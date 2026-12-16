/**
 * TEXT MESSAGES (Phase 4, Pro plan)
 *
 * What gets texted, and when:
 *   - "reply":       a short text sent with the first reply email, so the couple
 *                    knows to look (emails often land in spam)
 *   - "follow_up":   ONE short nudge with the first follow-up email (only one:
 *                    more would feel pushy). Has "Reply STOP to opt out".
 *   - "missed_call": "Sorry I missed your call, are you enquiring about a wedding?"
 *   - "manual":      typed by the supplier (or you) on the enquiry page
 *
 * Texts are short fixed templates, not AI, so they never need checking and
 * can't say anything wrong. The AI-written detail stays in the email.
 *
 * Safety rules (checked again right before every send, not just when queued):
 *   - Pro plan, texts switched on, a Twilio number set, client not paused
 *   - only UK mobiles; never anyone who replied STOP (or unsubscribed by email)
 *   - automatic texts only 8am–8pm UK time (missed-call replies go straight
 *     away: they've just rung), and at most MAX_TEXTS_PER_COUPLE_PER_DAY a day
 *   - follow-up texts stop the moment follow-ups stop (reply, booked, etc.)
 *
 * This file deliberately doesn't import the email engine (engine.ts imports
 * it), so the two can't get tangled up. Incoming texts and calls are handled
 * in inbound-sms.ts.
 */
import "server-only";
import { env } from "../env";
import { audit, errorText, logEvent } from "../log";
import { ukMobile } from "../phone";
import { isPro } from "../plans";
import { isWithinSendingHours, nextSendingTime, startOfLondonDay, tomorrowMorning } from "../schedule";
import { adminDb } from "../supabase/admin";
import { formatWeddingDate, STOP_STATUSES, type Client, type Enquiry, type Text, type TextKind } from "../types";
import { greetingName } from "../email/templates";
import { sendSms } from "./twilio";

const MAX_SEND_ATTEMPTS = 3;
/** Texts the supplier types themselves: a high limit, just to stop accidents. */
export const MANUAL_TEXTS_PER_DAY = 10;
/** Never send more than one "sorry I missed your call" text to the same number in this time. */
export const MISSED_CALL_TEXT_GAP_HOURS = 24;
const AUTOMATIC: TextKind[] = ["reply", "follow_up", "missed_call"];

// ---------------------------------------------------------------------------
// Can this business send texts at all?
// ---------------------------------------------------------------------------
type SmsClient = Pick<Client, "plan" | "sms_enabled" | "twilio_number" | "automations_paused">;
/** null = yes; otherwise a plain-English reason why not. */
export function smsBlockedReason(client: SmsClient): string | null {
  if (!isPro(client)) return "Texts are part of the Pro plan";
  if (!client.sms_enabled) return "Texts are switched off for this business";
  if (!client.twilio_number) return "No text number set up for this business yet";
  if (client.automations_paused) return "Automations are paused for this business";
  return null;
}

// ---------------------------------------------------------------------------
// The wording (short: one text is 160 characters; these are 1–2 texts long)
// ---------------------------------------------------------------------------
type Who = Pick<Client, "sign_off_name" | "business_name">;

export function replyTextBody(client: Who, enquiry: Pick<Enquiry, "couple_name">): string {
  return `Hi ${greetingName(enquiry.couple_name)}, it's ${client.sign_off_name} from ${client.business_name}. Thanks for your wedding enquiry! I've just emailed you all the details (worth checking your spam folder). Any questions, just reply to this text.`;
}

export function followUpTextBody(client: Who, enquiry: Pick<Enquiry, "couple_name" | "wedding_date">): string {
  const wedding = enquiry.wedding_date
    ? `your wedding on ${formatWeddingDate(enquiry.wedding_date).replace(/^\w+, /, "")}`
    : "your wedding";
  return `Hi ${greetingName(enquiry.couple_name)}, ${client.sign_off_name} from ${client.business_name} here. Just checking my email about ${wedding} reached you? Happy to help with anything. Reply STOP to opt out.`;
}

export function missedCallTextBody(client: Who & Pick<Client, "missed_call_text">): string {
  const custom = client.missed_call_text?.trim();
  if (custom) return custom;
  return `Hi, it's ${client.sign_off_name} from ${client.business_name}. Sorry I missed your call! Are you enquiring about a wedding? Reply with your date and venue and I'll get straight back to you.`;
}

// ---------------------------------------------------------------------------
// Opt-outs (STOP)
// ---------------------------------------------------------------------------
export async function isOptedOut(clientId: string, phone: string): Promise<boolean> {
  const { data } = await adminDb().from("sms_optouts").select("phone").eq("client_id", clientId).eq("phone", phone).maybeSingle();
  return !!data;
}

/** Never text this number again for this business, and cancel anything queued. */
export async function addSmsOptOut(clientId: string, phone: string, actor: string) {
  const mobile = ukMobile(phone);
  if (!mobile) return;
  const db = adminDb();
  const { error } = await db.from("sms_optouts").upsert({ client_id: clientId, phone: mobile }, { onConflict: "client_id,phone" });
  if (error) throw new Error(`Could not save the opt-out: ${error.message}`);
  await db.from("texts").update({ status: "cancelled", error: "They opted out of texts" })
    .eq("client_id", clientId).eq("to_phone", mobile).eq("status", "scheduled");
  await audit({ clientId, actor, action: "couple.sms_opted_out" });
}

/** Cancel queued texts for one enquiry (e.g. follow-ups stopped). */
export async function cancelPendingTexts(enquiryId: string, reason: string, kinds: TextKind[] = ["reply", "follow_up"]) {
  await adminDb().from("texts").update({ status: "cancelled", error: reason })
    .eq("enquiry_id", enquiryId).eq("status", "scheduled").in("kind", kinds);
}

// ---------------------------------------------------------------------------
// Queueing
// ---------------------------------------------------------------------------
/** Automatic texts sent to this number today (UK time), from any business. */
export async function countAutoTextsToday(phone: string): Promise<number> {
  const { count } = await adminDb().from("texts").select("id", { count: "exact", head: true })
    .eq("to_phone", phone).eq("status", "sent").in("kind", AUTOMATIC)
    .gte("sent_at", startOfLondonDay(new Date()).toISOString());
  return count ?? 0;
}

async function insertText(row: Partial<Text>): Promise<Text | null> {
  const { data, error } = await adminDb().from("texts").insert(row).select("*").single();
  if (error?.code === "23505") return null; // already queued (the safety-net index did its job)
  if (error || !data) throw new Error(`Could not queue the text: ${error?.message}`);
  return data as Text;
}

/**
 * Called just after an email goes to a couple. Queues the matching text,
 * if this business has texts and the couple gave a UK mobile.
 * Never throws: a text problem must never affect the email side.
 */
export async function queueCompanionText(client: Client, enquiry: Enquiry, emailKind: string, step: number) {
  try {
    const kind: TextKind | null =
      emailKind === "initial_reply" ? "reply" : emailKind === "follow_up" && step === 1 ? "follow_up" : null;
    if (!kind || smsBlockedReason(client) || !enquiry.mobile) return;
    if (await isOptedOut(client.id, enquiry.mobile)) return;
    const now = new Date();
    const when = isWithinSendingHours(now) ? now : nextSendingTime(now, 5);
    await insertText({
      client_id: client.id,
      enquiry_id: enquiry.id,
      direction: "outbound",
      kind,
      status: "scheduled",
      scheduled_for: when.toISOString(),
      to_phone: enquiry.mobile,
      from_phone: client.twilio_number,
      body: kind === "reply" ? replyTextBody(client, enquiry) : followUpTextBody(client, enquiry),
    });
  } catch (e) {
    await logEvent("warning", "sms", `Could not queue a text: ${errorText(e)}`, { enquiry_id: enquiry.id }, client.id);
  }
}

/** Queue a text right now (missed calls and manual texts) and send it straight away. */
export async function sendTextNow(opts: {
  client: Client; enquiry: Enquiry; kind: "missed_call" | "manual"; body: string; actor: string;
}): Promise<{ text: Text | null; outcome: string }> {
  const { client, enquiry } = opts;
  const blocked = smsBlockedReason(client);
  if (blocked) return { text: null, outcome: blocked };
  if (!enquiry.mobile) return { text: null, outcome: "No UK mobile number for this couple" };
  const body = opts.body.trim();
  if (!body) return { text: null, outcome: "The text is empty" };
  if (body.length > 600) return { text: null, outcome: "That's too long for a text (600 characters at most)" };
  const text = await insertText({
    client_id: client.id,
    enquiry_id: enquiry.id,
    direction: "outbound",
    kind: opts.kind,
    status: "scheduled",
    scheduled_for: new Date().toISOString(),
    to_phone: enquiry.mobile,
    from_phone: client.twilio_number,
    body,
    sent_by: opts.actor,
  });
  if (!text) return { text: null, outcome: "Already queued" };
  return { text, outcome: await processText(text) };
}

// ---------------------------------------------------------------------------
// The scheduler: send whatever is due
// ---------------------------------------------------------------------------
export async function runDueTexts(opts: { deadline?: number; limit?: number } = {}) {
  const db = adminDb();
  // If a run crashed mid-send, put the text back in the queue after 5 minutes.
  await db.from("texts").update({ status: "scheduled", error: "Interrupted – retrying" })
    .eq("status", "sending").lt("updated_at", new Date(Date.now() - 5 * 60_000).toISOString());

  const { data, error } = await db.from("texts").select("*")
    .eq("status", "scheduled").lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for", { ascending: true }).limit(opts.limit ?? 20);
  if (error) throw new Error(`Could not load due texts: ${error.message}`);
  const results: { textId: string; outcome: string }[] = [];
  for (const t of (data ?? []) as Text[]) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    results.push({ textId: t.id, outcome: await processText(t) });
  }
  return results;
}

export async function processText(t: Text): Promise<string> {
  const db = adminDb();
  // "Claim" it so two runs at once can't both send it.
  const { data: claimed } = await db.from("texts").update({ status: "sending" })
    .eq("id", t.id).eq("status", "scheduled").select("id").maybeSingle();
  if (!claimed) return "skipped (already being handled)";

  const update = async (patch: Partial<Text>) => {
    const { error } = await db.from("texts").update(patch).eq("id", t.id);
    if (error) throw new Error(`Could not update text: ${error.message}`);
  };
  const cancel = async (reason: string) => {
    await update({ status: "cancelled", error: reason });
    return `cancelled: ${reason}`;
  };

  try {
    const [{ data: client }, { data: enquiry }] = await Promise.all([
      db.from("clients").select("*").eq("id", t.client_id).single(),
      db.from("enquiries").select("*").eq("id", t.enquiry_id).single(),
    ]);
    if (!client || !enquiry) return cancel("Business or enquiry no longer exists");
    const c = client as Client;
    const e = enquiry as Enquiry;

    // --- Should it still go at all? ---
    const blocked = smsBlockedReason(c);
    if (blocked) return cancel(blocked);
    const to = ukMobile(t.to_phone);
    if (!to) return cancel("Not a UK mobile number");
    if (await isOptedOut(c.id, to)) return cancel("They opted out of texts");
    if (t.kind === "follow_up" && (!e.sequence_active || STOP_STATUSES.includes(e.status))) {
      return cancel("Follow-ups were stopped");
    }

    // --- Timing and daily limits ---
    const now = new Date();
    if (t.kind === "manual") {
      const { count } = await db.from("texts").select("id", { count: "exact", head: true })
        .eq("to_phone", to).eq("status", "sent").eq("direction", "outbound")
        .gte("sent_at", startOfLondonDay(now).toISOString());
      if ((count ?? 0) >= MANUAL_TEXTS_PER_DAY) return cancel(`Daily limit of ${MANUAL_TEXTS_PER_DAY} texts to this number reached`);
    } else {
      if (t.kind !== "missed_call" && !isWithinSendingHours(now)) {
        const later = nextSendingTime(now, 5);
        await update({ status: "scheduled", scheduled_for: later.toISOString() });
        return "moved to sending hours";
      }
      if ((await countAutoTextsToday(to)) >= env.maxTextsPerCouplePerDay) {
        if (t.kind === "missed_call") return cancel("Daily text limit reached for this number");
        await update({ status: "scheduled", scheduled_for: tomorrowMorning(now).toISOString() });
        await logEvent("info", "rate-limit", "Daily text limit reached for one couple; text moved to tomorrow", { text_id: t.id }, c.id);
        return "daily limit reached, moved to tomorrow";
      }
    }

    // --- Send it ---
    const result = await sendSms({ to, from: c.twilio_number!, body: t.body });
    const sentAt = new Date().toISOString();
    await update({ status: "sent", sent_at: sentAt, provider_id: result.id, error: null, to_phone: to });
    await audit({
      clientId: c.id, enquiryId: e.id, actor: t.sent_by ?? "system", action: "text.sent",
      details: { text_id: t.id, kind: t.kind, to: result.deliveredTo, test_mode: env.testMode, dry_run: result.dryRun },
    });
    if (t.kind === "missed_call") {
      // Counts as the first reply (for reply-time stats) if nothing else has gone yet.
      if (!e.first_reply_at) {
        await db.from("enquiries").update({
          first_reply_at: sentAt,
          ...(e.status === "new" ? { status: "replied", status_changed_at: sentAt } : {}),
        }).eq("id", e.id);
      }
      await db.from("missed_calls").update({ texted_back: true }).eq("enquiry_id", e.id).eq("texted_back", false);
    }
    return "sent";
  } catch (err) {
    const attempts = t.attempts + 1;
    const giveUp = attempts >= MAX_SEND_ATTEMPTS;
    await update({
      status: giveUp ? "failed" : "scheduled",
      attempts,
      error: errorText(err),
      scheduled_for: new Date(Date.now() + attempts * 5 * 60_000).toISOString(),
    }).catch(() => {});
    await logEvent(giveUp ? "error" : "warning", "sms",
      giveUp ? `Gave up on a text after ${attempts} tries: ${errorText(err)}` : `Problem sending a text, will retry: ${errorText(err)}`,
      { text_id: t.id, enquiry_id: t.enquiry_id }, t.client_id);
    return `error: ${errorText(err)}`;
  }
}
