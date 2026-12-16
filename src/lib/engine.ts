/**
 * THE ENGINE: everything that happens automatically.
 *
 *   createEnquiry()     a couple got in touch → save it → queue the instant reply
 *   runDueWork()        called every minute: drafts, approvals and sending
 *   approveMessage()    supplier tapped "Approve" (optionally after editing)
 *   rejectMessage()     supplier tapped "Don't send"
 *   handleCoupleReply() the couple replied → stop follow-ups, tell the supplier
 *   stopSequence()      stop all future follow-ups for one enquiry
 *   unsubscribe()       couple clicked "stop emails" (permanent)
 *   deleteEnquiry()     UK GDPR "please delete my data" request
 *
 * It uses the service-role database client because it runs without a
 * logged-in person (e.g. on a timer). Anything a PERSON triggers must be
 * permission-checked by the caller first (see src/app/**\/actions.ts).
 */
import "server-only";
import { draftMessage } from "./ai/claude";
import { FLAG_LABELS, hasHardFlag, type Flag } from "./ai/guardrails";
import { approvalEmail, coupleEmail, coupleReplyForward } from "./email/templates";
import { sendEmail } from "./email/send";
import { env } from "./env";
import { audit, errorText, logEvent } from "./log";
import {
  followUpTime, isClosingStep, isWithinSendingHours, nextSendingTime, startOfLondonDay, tomorrowMorning,
} from "./schedule";
import { adminDb } from "./supabase/admin";
import { addSmsOptOut, cancelPendingTexts, queueCompanionText } from "./sms/texts";
import { approvalToken, unsubscribeToken } from "./tokens";
import { STOP_STATUSES, type Client, type Enquiry, type EnquiryStatus, type Message } from "./types";

const MAX_SEND_ATTEMPTS = 3;

// ---------------------------------------------------------------------------
// Small database helpers
// ---------------------------------------------------------------------------
export async function getClient(id: string): Promise<Client> {
  const { data, error } = await adminDb().from("clients").select("*").eq("id", id).single();
  if (error || !data) throw new Error(`Client not found (${error?.message ?? id})`);
  return data as Client;
}
export async function getEnquiry(id: string): Promise<Enquiry> {
  const { data, error } = await adminDb().from("enquiries").select("*").eq("id", id).single();
  if (error || !data) throw new Error(`Enquiry not found (${error?.message ?? id})`);
  return data as Enquiry;
}
async function updateMessage(id: string, patch: Partial<Message>) {
  const { error } = await adminDb().from("messages").update(patch).eq("id", id);
  if (error) throw new Error(`Could not update message: ${error.message}`);
}
export async function isSuppressed(clientId: string, email: string): Promise<boolean> {
  const { data } = await adminDb()
    .from("suppressions").select("email").eq("client_id", clientId).eq("email", email.toLowerCase()).maybeSingle();
  return !!data;
}

export function normaliseEmail(email: string | null | undefined): string | null {
  const e = (email ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

// ---------------------------------------------------------------------------
// 1. A new enquiry arrives
// ---------------------------------------------------------------------------
export type NewEnquiry = {
  source: "form" | "email" | "manual" | "phone" | "sms";
  sourceRef?: string | null;
  couple_name?: string | null;
  email?: string | null;
  phone?: string | null;
  wedding_date?: string | null;
  venue?: string | null;
  guest_count?: number | null;
  budget?: string | null;
  message?: string | null;
  original_email?: string | null;
  value_pence?: number | null;
  /** Anything set here means "a human must approve before sending". */
  needs_attention?: string | null;
  /** true = save it but don't send the instant reply (e.g. you already replied). */
  skipReply?: boolean;
  /** true = a couple who already booked (added only so they get a review request). */
  pastCustomer?: boolean;
};

export async function createEnquiry(clientId: string, input: NewEnquiry, actor: string) {
  const db = adminDb();
  const client = await getClient(clientId);
  const email = normaliseEmail(input.email);

  let needsAttention = input.needs_attention ?? null;
  if (!email && !needsAttention) needsAttention = "No email address for the couple – reply to them yourself.";
  if (client.automations_paused) needsAttention = "Automations are paused for this client – nothing was sent.";

  const { data: enquiry, error } = await db
    .from("enquiries")
    .insert({
      client_id: clientId,
      source: input.source,
      source_ref: input.sourceRef ?? null,
      couple_name: input.couple_name?.trim() || null,
      email,
      phone: input.phone?.trim() || null,
      wedding_date: input.wedding_date || null,
      venue: input.venue?.trim() || null,
      guest_count: input.guest_count ?? null,
      budget: input.budget?.trim() || null,
      message: input.message?.trim() || null,
      original_email: input.original_email ?? null,
      value_pence: input.value_pence ?? null,
      needs_attention: input.pastCustomer ? null : needsAttention,
      sequence_active: !!email && !client.automations_paused && !input.skipReply && !input.pastCustomer,
      // PECR: why we're allowed to email them
      consent_basis: input.pastCustomer ? "past_customer" : "couple_enquired",
      // Past customers are "booked" but aren't counted as new bookings in stats and reports.
      ...(input.pastCustomer ? { status: "booked" } : {}),
    })
    .select("*")
    .single();
  if (error || !enquiry) throw new Error(`Could not save the enquiry: ${error?.message}`);

  await audit({ clientId, enquiryId: enquiry.id, actor, action: "enquiry.created", details: { source: input.source } });

  let queued = false;
  if (email && !input.skipReply && !input.pastCustomer && !client.automations_paused && !(await isSuppressed(clientId, email))) {
    const { error: mErr } = await db.from("messages").insert({
      client_id: clientId,
      enquiry_id: enquiry.id,
      direction: "outbound",
      kind: "initial_reply",
      step: 0,
      status: "scheduled",
      scheduled_for: new Date().toISOString(),
      to_email: email,
    });
    if (mErr) throw new Error(`Could not queue the reply: ${mErr.message}`);
    queued = true;
  }
  return { enquiry: enquiry as Enquiry, queued };
}

// ---------------------------------------------------------------------------
// 2. The scheduler: process everything that's due
// ---------------------------------------------------------------------------
export type WorkResult = { messageId: string; outcome: string };

/**
 * Process due messages. Stops starting new work after `timeBudgetMs` so it
 * finishes inside the hosting time limit; anything left is picked up next minute.
 */
export async function runDueWork(opts: { limit?: number; timeBudgetMs?: number; onlyEnquiryId?: string } = {}) {
  const started = Date.now();
  const db = adminDb();
  await recoverStuckMessages();

  let q = db
    .from("messages")
    .select("*")
    .in("status", ["scheduled", "approved"])
    .lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(opts.limit ?? 20);
  if (opts.onlyEnquiryId) q = q.eq("enquiry_id", opts.onlyEnquiryId);
  const { data, error } = await q;
  if (error) throw new Error(`Could not load due messages: ${error.message}`);

  const results: WorkResult[] = [];
  for (const m of (data ?? []) as Message[]) {
    if (Date.now() - started > (opts.timeBudgetMs ?? 20_000)) break;
    results.push({ messageId: m.id, outcome: await processMessage(m) });
  }
  return results;
}

/** If a run crashed mid-way, put its messages back in the queue after 5 minutes. */
async function recoverStuckMessages() {
  const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const db = adminDb();
  await db.from("messages").update({ status: "approved", error: "Interrupted – retrying" })
    .eq("status", "sending").lt("updated_at", cutoff).not("approved_at", "is", null);
  await db.from("messages").update({ status: "scheduled", error: "Interrupted – retrying" })
    .eq("status", "sending").lt("updated_at", cutoff).is("approved_at", null);
}

/** Handle one due message. Returns a short description of what happened. */
export async function processMessage(m: Message): Promise<string> {
  const db = adminDb();
  const wasApproved = m.status === "approved";
  const backTo = wasApproved ? "approved" : "scheduled";

  // "Claim" the message so two runs at once can't both send it.
  const { data: claimed } = await db
    .from("messages").update({ status: "sending" }).eq("id", m.id).eq("status", m.status).select("id").maybeSingle();
  if (!claimed) return "skipped (already being handled)";

  try {
    const [client, enquiry] = await Promise.all([getClient(m.client_id), getEnquiry(m.enquiry_id)]);
    const cancel = async (reason: string) => {
      await updateMessage(m.id, { status: "cancelled", error: reason });
      return `cancelled: ${reason}`;
    };

    // --- Should this message still go at all? ---
    if (client.automations_paused) return cancel("Automations are paused for this client");
    if (m.kind !== "initial_reply" && !enquiry.sequence_active) return cancel("Follow-ups were stopped");
    if (m.kind !== "initial_reply" && STOP_STATUSES.includes(enquiry.status)) return cancel(`Enquiry is ${enquiry.status}`);
    if (!enquiry.email) return cancel("No email address for the couple");
    if (await isSuppressed(client.id, enquiry.email)) return cancel("The couple unsubscribed");

    // --- Write the email if it hasn't been written yet ---
    let body = m.body;
    let subject = m.subject;
    let flags = m.ai_flags as Flag[];
    if (!body) {
      const draft =
        m.kind === "initial_reply"
          ? await draftMessage(client, enquiry, { type: "initial" })
          : await draftMessage(client, enquiry, {
              type: "follow_up",
              step: m.step,
              total: client.followup_days.length + 1,
              closing: m.kind === "closing",
              previous: await previousBodies(enquiry.id),
            });
      body = draft.body;
      subject = draft.subject;
      flags = draft.flags;
      await updateMessage(m.id, { body, subject, ai_flags: flags });
      await audit({
        clientId: client.id, enquiryId: enquiry.id, actor: "system", action: "message.drafted",
        details: { message_id: m.id, kind: m.kind, flags },
      });
    }

    // --- Does a person need to approve it first? ---
    const isFollowUp = m.kind !== "initial_reply";
    const needsApproval =
      !wasApproved &&
      (hasHardFlag(flags) ||
        !!enquiry.needs_attention ||
        (client.reply_mode === "approve" && (!isFollowUp || client.followups_need_approval)));
    if (needsApproval) {
      await updateMessage(m.id, { status: "pending_approval", error: null });
      await requestApproval(client, enquiry, { ...m, body: body!, ai_flags: flags });
      return "waiting for approval";
    }

    // --- Timing rules ---
    const now = new Date();
    if (isFollowUp && !isWithinSendingHours(now)) {
      const later = nextSendingTime(now, 5);
      await updateMessage(m.id, { status: backTo, scheduled_for: later.toISOString() });
      return `moved to sending hours (${later.toISOString()})`;
    }
    const sentToday = await countSentToday(enquiry.email);
    if (sentToday >= env.maxEmailsPerCouplePerDay) {
      const later = tomorrowMorning(now);
      await updateMessage(m.id, { status: backTo, scheduled_for: later.toISOString() });
      await logEvent("info", "rate-limit", `Daily limit reached for one couple; email moved to tomorrow`, { message_id: m.id }, client.id);
      return "daily limit reached, moved to tomorrow";
    }

    // --- Send it ---
    await sendToCouple(client, enquiry, { ...m, body: body!, subject: subject! });
    return "sent";
  } catch (e) {
    const attempts = m.attempts + 1;
    const giveUp = attempts >= MAX_SEND_ATTEMPTS;
    await updateMessage(m.id, {
      status: giveUp ? "failed" : backTo,
      attempts,
      error: errorText(e),
      scheduled_for: new Date(Date.now() + attempts * 5 * 60 * 1000).toISOString(),
    }).catch(() => {});
    await logEvent(
      giveUp ? "error" : "warning",
      "send",
      giveUp ? `Gave up on a message after ${attempts} tries: ${errorText(e)}` : `Problem with a message, will retry: ${errorText(e)}`,
      { message_id: m.id, enquiry_id: m.enquiry_id },
      m.client_id,
    );
    return `error: ${errorText(e)}`;
  }
}

async function previousBodies(enquiryId: string): Promise<string[]> {
  const { data } = await adminDb()
    .from("messages").select("body").eq("enquiry_id", enquiryId).eq("direction", "outbound").eq("status", "sent")
    .order("sent_at", { ascending: true });
  return (data ?? []).map((r) => r.body as string).filter(Boolean);
}

/**
 * How many emails has this couple had from us today (UK time)?
 * Counts replies/follow-ups AND review requests, for the daily limit.
 */
export async function countSentToday(email: string): Promise<number> {
  const db = adminDb();
  const since = startOfLondonDay(new Date()).toISOString();
  const e = email.toLowerCase();
  const [messages, reviews, reminders] = await Promise.all([
    db.from("messages").select("id", { count: "exact", head: true })
      .eq("to_email", e).eq("status", "sent").gte("sent_at", since),
    db.from("review_requests").select("id", { count: "exact", head: true })
      .eq("to_email", e).gte("sent_at", since),
    db.from("review_requests").select("id", { count: "exact", head: true })
      .eq("to_email", e).gte("reminder_sent_at", since),
  ]);
  return (messages.count ?? 0) + (reviews.count ?? 0) + (reminders.count ?? 0);
}

/** Email the supplier an Approve / Edit / Don't send request. */
async function requestApproval(client: Client, enquiry: Enquiry, m: Message) {
  const token = approvalToken(m.id, env.appSecret);
  const base = `${env.appUrl}/r/${token}`;
  const email = approvalEmail({
    client,
    enquiry,
    draft: m.body ?? "",
    flags: (m.ai_flags as Flag[]).map((f) => FLAG_LABELS[f] ?? f),
    isFollowUp: m.kind !== "initial_reply",
    links: { approve: `${base}?do=approve`, edit: base, reject: `${base}?do=reject` },
  });
  try {
    await sendEmail({ to: client.contact_email, fromName: "Nettrack", fromLocalPart: "approvals", ...email });
    await audit({ clientId: client.id, enquiryId: enquiry.id, actor: "system", action: "approval.requested", details: { message_id: m.id } });
  } catch (e) {
    // The draft is still waiting in the dashboard, so this isn't fatal.
    await logEvent("error", "approval-email", `Could not email ${client.business_name} for approval: ${errorText(e)}`, { message_id: m.id }, client.id);
  }
}

/** Actually send an email to the couple, then update everything. */
async function sendToCouple(client: Client, enquiry: Enquiry, m: Message) {
  const db = adminDb();
  const isFollowUp = m.kind !== "initial_reply";
  const unsubUrl = `${env.appUrl}/u/${unsubscribeToken(client.id, enquiry.email!, env.appSecret)}`;
  const { text, html } = coupleEmail(client, m.body!, isFollowUp ? unsubUrl : null);

  const result = await sendEmail({
    to: enquiry.email!,
    fromName: `${client.sign_off_name} – ${client.business_name}`,
    fromLocalPart: client.slug,
    subject: m.subject ?? `Your wedding enquiry with ${client.business_name}`,
    text,
    html,
    // Replies come back to us (so we can stop follow-ups), then get passed on to the supplier.
    replyTo: env.inboundDomain ? `reply+${enquiry.reply_token}@${env.inboundDomain}` : client.contact_email,
    headers: isFollowUp
      ? {
          "List-Unsubscribe": `<${env.appUrl}/api/unsubscribe/${unsubscribeToken(client.id, enquiry.email!, env.appSecret)}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        }
      : undefined,
  });

  const sentAt = new Date();
  await updateMessage(m.id, {
    status: "sent", sent_at: sentAt.toISOString(), provider_id: result.id, error: null, to_email: enquiry.email!,
  });

  // Move the enquiry along the pipeline.
  const patch: Partial<Enquiry> = {};
  if (m.kind === "initial_reply") {
    patch.first_reply_at = enquiry.first_reply_at ?? sentAt.toISOString();
    if (enquiry.status === "new") patch.status = "replied";
  } else if (enquiry.status === "new" || enquiry.status === "replied") {
    patch.status = "follow_up";
  }
  if (patch.status) patch.status_changed_at = sentAt.toISOString();
  if (Object.keys(patch).length) await db.from("enquiries").update(patch).eq("id", enquiry.id);

  await audit({
    clientId: client.id, enquiryId: enquiry.id, actor: "system", action: "message.sent",
    details: { message_id: m.id, kind: m.kind, step: m.step, to: result.deliveredTo, test_mode: env.testMode, dry_run: result.dryRun },
  });

  // Phase 4: a short text to go with it (Pro clients, UK mobiles only; never throws).
  await queueCompanionText(client, enquiry, m.kind, m.step);

  // Queue the next follow-up.
  const firstReplyAt = new Date(patch.first_reply_at ?? enquiry.first_reply_at ?? sentAt);
  await scheduleNextFollowUp(client, enquiry, m.step + 1, firstReplyAt);
}

async function scheduleNextFollowUp(client: Client, enquiry: Enquiry, step: number, firstReplyAt: Date) {
  const fresh = await getEnquiry(enquiry.id); // the couple may have replied a moment ago
  if (!fresh.sequence_active || STOP_STATUSES.includes(fresh.status)) return;
  const when = followUpTime(firstReplyAt, client.followup_days, step);
  if (!when) return; // no more follow-ups
  const { error } = await adminDb().from("messages").insert({
    client_id: client.id,
    enquiry_id: enquiry.id,
    direction: "outbound",
    kind: isClosingStep(client.followup_days, step) ? "closing" : "follow_up",
    step,
    status: "scheduled",
    scheduled_for: when.toISOString(),
    to_email: fresh.email,
  });
  // 23505 = already queued (the safety-net index did its job)
  if (error && error.code !== "23505") throw new Error(`Could not queue follow-up: ${error.message}`);
}

// ---------------------------------------------------------------------------
// 3. Approve / reject (the CALLER must already have checked permission)
// ---------------------------------------------------------------------------
export async function approveMessage(messageId: string, opts: { editedBody?: string; actor: string; userId?: string | null }) {
  const db = adminDb();
  const patch: Partial<Message> = {
    status: "approved",
    approved_at: new Date().toISOString(),
    approved_by: opts.userId ?? null,
    scheduled_for: new Date().toISOString(),
    error: null,
  };
  if (opts.editedBody !== undefined) {
    const body = opts.editedBody.trim();
    if (!body) throw new Error("The message can't be empty.");
    patch.body = body;
  }
  const { data, error } = await db
    .from("messages").update(patch).eq("id", messageId).eq("status", "pending_approval").select("*").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This message has already been dealt with.");
  await audit({
    clientId: data.client_id, enquiryId: data.enquiry_id, actor: opts.actor,
    action: opts.editedBody !== undefined ? "message.edited_and_approved" : "message.approved",
    details: { message_id: messageId },
  });
  return data as Message;
}

export async function rejectMessage(messageId: string, opts: { actor: string }) {
  const db = adminDb();
  const { data, error } = await db
    .from("messages").update({ status: "rejected" }).eq("id", messageId).eq("status", "pending_approval")
    .select("*").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This message has already been dealt with.");
  await audit({ clientId: data.client_id, enquiryId: data.enquiry_id, actor: opts.actor, action: "message.rejected", details: { message_id: messageId } });
  // Saying "don't send" to a follow-up means: stop following this couple up.
  if (data.kind !== "initial_reply") await stopSequence(data.enquiry_id, "Supplier chose not to send a follow-up", opts.actor);
  return data as Message;
}

// ---------------------------------------------------------------------------
// 4. Stopping follow-ups
// ---------------------------------------------------------------------------
export async function stopSequence(enquiryId: string, reason: string, actor: string) {
  const db = adminDb();
  const enquiry = await getEnquiry(enquiryId);
  await db.from("enquiries").update({ sequence_active: false }).eq("id", enquiryId);
  const { data: cancelled } = await db
    .from("messages")
    .update({ status: "cancelled", error: reason })
    .eq("enquiry_id", enquiryId)
    .in("kind", ["follow_up", "closing"])
    .in("status", ["scheduled", "pending_approval", "approved"])
    .select("id");
  await cancelPendingTexts(enquiryId, reason);
  await audit({
    clientId: enquiry.client_id, enquiryId, actor, action: "sequence.stopped",
    details: { reason, cancelled: cancelled?.length ?? 0 },
  });
}

/** Called after anyone changes an enquiry's status. */
export async function onStatusChanged(enquiryId: string, status: EnquiryStatus, actor: string) {
  await adminDb().from("enquiries").update({ status_changed_at: new Date().toISOString() }).eq("id", enquiryId);
  if (STOP_STATUSES.includes(status)) await stopSequence(enquiryId, `Marked as ${status.replace("_", " ")}`, actor);
}

// ---------------------------------------------------------------------------
// 5. The couple replied
// ---------------------------------------------------------------------------
export async function handleCoupleReply(opts: {
  replyToken: string;
  fromEmail: string;
  text: string;
  providerId: string;
}) {
  const db = adminDb();
  const { data: enquiry } = await db.from("enquiries").select("*").eq("reply_token", opts.replyToken).maybeSingle();
  if (!enquiry) {
    await logEvent("warning", "inbound", "A reply arrived with an unknown reply code", { provider_id: opts.providerId });
    return { ok: false as const };
  }
  const e = enquiry as Enquiry;
  const client = await getClient(e.client_id);

  // Save the reply (provider_id is unique, so a repeated webhook can't save it twice)
  const { error } = await db.from("messages").insert({
    client_id: e.client_id,
    enquiry_id: e.id,
    direction: "inbound",
    kind: "couple_reply",
    step: -1,
    status: "received",
    to_email: null,
    subject: null,
    body: opts.text.slice(0, 20000),
    provider_id: opts.providerId,
    sent_at: new Date().toISOString(),
  });
  if (error?.code === "23505") return { ok: true as const, duplicate: true };
  if (error) throw new Error(`Could not save the reply: ${error.message}`);

  await db.from("enquiries").update({ couple_replied_at: new Date().toISOString() }).eq("id", e.id);
  await stopSequence(e.id, "The couple replied", "couple");

  // Pass the reply on to the supplier's own inbox.
  const fwd = coupleReplyForward(client, e, opts.text);
  try {
    await sendEmail({
      to: client.contact_email,
      fromName: `${e.couple_name ?? "Couple"} via Nettrack`,
      fromLocalPart: "replies",
      replyTo: normaliseEmail(opts.fromEmail) ?? e.email ?? undefined,
      ...fwd,
    });
  } catch (err) {
    await logEvent("error", "forward-reply", `Could not forward a couple's reply to ${client.business_name}: ${errorText(err)}`, { enquiry_id: e.id }, client.id);
  }
  return { ok: true as const, duplicate: false };
}

// ---------------------------------------------------------------------------
// 6. Unsubscribe and GDPR deletion
// ---------------------------------------------------------------------------
export async function unsubscribe(clientId: string, email: string) {
  const db = adminDb();
  const e = email.toLowerCase();
  await db.from("suppressions").upsert({ client_id: clientId, email: e, reason: "unsubscribed" }, { onConflict: "client_id,email" });
  const { data: enquiries } = await db.from("enquiries").select("id, mobile").eq("client_id", clientId).eq("email", e);
  for (const row of enquiries ?? []) {
    await stopSequence(row.id, "The couple unsubscribed", "couple");
    // Opting out of emails means no texts either.
    if (row.mobile) await addSmsOptOut(clientId, row.mobile as string, "couple");
  }
  // No review request or reminder either.
  await db.from("review_requests").update({ status: "cancelled", next_action_at: null, error: "The couple unsubscribed" })
    .eq("client_id", clientId).eq("to_email", e).eq("status", "scheduled");
  await db.from("review_requests").update({ next_action_at: null, error: "The couple unsubscribed" })
    .eq("client_id", clientId).eq("to_email", e).eq("status", "sent");
  await audit({ clientId, actor: "couple", action: "couple.unsubscribed" });
}

/** Permanently delete an enquiry and all its messages (admin only – caller checks). */
export async function deleteEnquiry(enquiryId: string, actor: string) {
  const enquiry = await getEnquiry(enquiryId);
  const { error } = await adminDb().from("enquiries").delete().eq("id", enquiryId);
  if (error) throw new Error(error.message);
  // Their texts go with the enquiry automatically; missed-call records hold their number too.
  await adminDb().from("missed_calls").delete().eq("enquiry_id", enquiryId);
  // The audit entry deliberately contains no personal details.
  await audit({ clientId: enquiry.client_id, enquiryId, actor, action: "enquiry.deleted_gdpr" });
}
