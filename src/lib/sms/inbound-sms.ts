/**
 * Incoming texts and missed calls (Phase 4). Twilio calls our webhooks
 * (src/app/api/twilio/...), and those call these functions.
 *
 *   handleInboundSms()  a couple texted the supplier's Nettrack number:
 *                       STOP → opt them out for good; otherwise save it,
 *                       stop follow-ups, and email it on to the supplier.
 *   handleMissedCall()  a call wasn't answered: text them back (if we can)
 *                       and tell the supplier.
 *
 * PECR: we only text people who contacted the supplier first (they texted or
 * rang), and STOP is respected permanently.
 */
import "server-only";
import { createEnquiry, stopSequence } from "../engine";
import { missedCallEmail, textForwardEmail } from "../email/templates";
import { sendEmail } from "../email/send";
import { env } from "../env";
import { audit, errorText, logEvent } from "../log";
import { isStopMessage, isWithheld, ukMobile, ukPhone } from "../phone";
import { adminDb } from "../supabase/admin";
import type { Client, Enquiry } from "../types";
import {
  addSmsOptOut, isOptedOut, MISSED_CALL_TEXT_GAP_HOURS, missedCallTextBody, sendTextNow, smsBlockedReason,
} from "./texts";

/** Which business owns this Twilio number? */
export async function clientByNumber(twilioNumber: string): Promise<Client | null> {
  const n = ukPhone(twilioNumber);
  if (!n) return null;
  const { data } = await adminDb().from("clients").select("*").eq("twilio_number", n).maybeSingle();
  return (data as Client) ?? null;
}

/** This person's most recent enquiry with the business (matched on their number). */
async function latestEnquiryFor(clientId: string, phone: string): Promise<Enquiry | null> {
  const mobile = ukMobile(phone);
  const db = adminDb();
  const q = db.from("enquiries").select("*").eq("client_id", clientId).order("received_at", { ascending: false }).limit(1);
  const { data } = mobile ? await q.eq("mobile", mobile) : await q.eq("phone", phone);
  return ((data ?? [])[0] as Enquiry) ?? null;
}

function enquiryUrl(id: string) {
  return `${env.appUrl}/enquiries/${id}`;
}

async function emailSupplier(client: Client, email: { subject: string; text: string; html: string }, what: string) {
  try {
    await sendEmail({ to: client.contact_email, fromName: "Nettrack", fromLocalPart: "alerts", ...email });
  } catch (e) {
    await logEvent("error", "sms", `Could not email ${client.business_name} about ${what}: ${errorText(e)}`, {}, client.id);
  }
}

// ---------------------------------------------------------------------------
// A text came in
// ---------------------------------------------------------------------------
export async function handleInboundSms(p: { to: string; from: string; body: string; sid: string }) {
  const db = adminDb();
  const client = await clientByNumber(p.to);
  if (!client) {
    await logEvent("warning", "sms", "A text arrived for a number that isn't linked to any business", { to: p.to });
    return { ok: false as const, reason: "unknown number" };
  }
  const mobile = ukMobile(p.from);
  const from = mobile ?? p.from;
  const body = p.body.trim().slice(0, 1000) || "(empty text)";

  // Twilio can send the same webhook twice: ignore repeats.
  const { data: seen } = await db.from("texts").select("id").eq("provider_id", p.sid).maybeSingle();
  if (seen) return { ok: true as const, duplicate: true };

  let enquiry = await latestEnquiryFor(client.id, from);

  // STOP: opt out permanently and stop all follow-ups to them.
  if (isStopMessage(body)) {
    if (mobile) await addSmsOptOut(client.id, mobile, "couple");
    if (enquiry) {
      await saveIncoming(client, enquiry, from, body, p.sid);
      if (enquiry.sequence_active) await stopSequence(enquiry.id, "The couple texted STOP", "couple");
    }
    return { ok: true as const, stop: true };
  }

  const isNew = !enquiry;
  if (!enquiry) {
    // Someone new texted the number: add them as an enquiry for the supplier to answer.
    const created = await createEnquiry(client.id, {
      source: "sms",
      phone: from,
      message: body,
      needs_attention: "New text message: reply to them from this page or give them a ring.",
      skipReply: true,
    }, "couple");
    enquiry = created.enquiry;
  }
  const saved = await saveIncoming(client, enquiry, from, body, p.sid);
  if (!saved) return { ok: true as const, duplicate: true };

  if (!isNew) {
    // Flag it on the dashboard so the supplier answers them.
    await db.from("enquiries").update({
      couple_replied_at: new Date().toISOString(),
      needs_attention: "They texted you: reply from this page or give them a ring.",
    }).eq("id", enquiry.id);
    if (enquiry.sequence_active) await stopSequence(enquiry.id, "The couple replied by text", "couple");
  }
  await emailSupplier(client, textForwardEmail(client, enquiry, body, isNew, enquiryUrl(enquiry.id)), "a text");
  return { ok: true as const, duplicate: false, enquiryId: enquiry.id };
}

/** Save an incoming text. Returns false if it was already saved. */
async function saveIncoming(client: Client, enquiry: Enquiry, from: string, body: string, sid: string): Promise<boolean> {
  const { error } = await adminDb().from("texts").insert({
    client_id: client.id,
    enquiry_id: enquiry.id,
    direction: "inbound",
    kind: "couple_text",
    status: "received",
    from_phone: from,
    to_phone: client.twilio_number,
    body,
    provider_id: sid,
    sent_at: new Date().toISOString(),
  });
  if (error?.code === "23505") return false;
  if (error) throw new Error(`Could not save the text: ${error.message}`);
  await audit({ clientId: client.id, enquiryId: enquiry.id, actor: "couple", action: "text.received" });
  return true;
}

// ---------------------------------------------------------------------------
// A call was missed
// ---------------------------------------------------------------------------
export async function handleMissedCall(p: { client: Client; from: string; callSid: string }) {
  const { client } = p;
  const db = adminDb();
  const withheld = isWithheld(p.from);
  const phone = withheld ? null : (ukPhone(p.from) ?? p.from);
  const mobile = phone ? ukMobile(phone) : null;

  // One row per call: Twilio can repeat a webhook, and we must only act once.
  const { error: dupErr } = await db.from("missed_calls").insert({ call_sid: p.callSid, client_id: client.id, from_phone: phone });
  if (dupErr?.code === "23505") return { ok: true as const, duplicate: true };
  if (dupErr) throw new Error(`Could not save the missed call: ${dupErr.message}`);
  await audit({ clientId: client.id, actor: "system", action: "call.missed", details: { withheld } });

  if (!phone) {
    await emailSupplier(client, missedCallEmail({ client, phone: null, textedBack: false, reason: null, enquiryUrl: null }), "a missed call");
    return { ok: true as const, textedBack: false };
  }

  // Link it to their recent enquiry (last 90 days), or start a new one.
  let enquiry = await latestEnquiryFor(client.id, phone);
  const recent = enquiry && Date.now() - new Date(enquiry.received_at).getTime() < 90 * 86_400_000;
  if (!enquiry || !recent) {
    const created = await createEnquiry(client.id, {
      source: "phone",
      phone,
      message: "(Missed phone call)",
      needs_attention: mobile
        ? "Missed call: we texted them back. Give them a ring too."
        : "Missed call from a landline (can't text it): give them a ring back.",
      skipReply: true,
    }, "system");
    enquiry = created.enquiry;
  }
  await db.from("missed_calls").update({ enquiry_id: enquiry.id }).eq("call_sid", p.callSid);

  // Text them back, unless there's a good reason not to.
  let reason: string | null = smsBlockedReason(client);
  if (!reason && !mobile) reason = "it's a landline";
  if (!reason && (await isOptedOut(client.id, mobile!))) reason = "they've opted out of texts";
  if (!reason) {
    const since = new Date(Date.now() - MISSED_CALL_TEXT_GAP_HOURS * 3_600_000).toISOString();
    const { count } = await db.from("texts").select("id", { count: "exact", head: true })
      .eq("client_id", client.id).eq("to_phone", mobile!).eq("kind", "missed_call").gte("created_at", since);
    if ((count ?? 0) > 0) reason = "we already texted them about a missed call today";
  }
  let textedBack = false;
  if (!reason) {
    const { outcome } = await sendTextNow({ client, enquiry, kind: "missed_call", body: missedCallTextBody(client), actor: "system" });
    textedBack = outcome === "sent";
    if (!textedBack) reason = outcome;
  }

  await emailSupplier(client, missedCallEmail({ client, phone, textedBack, reason, enquiryUrl: enquiryUrl(enquiry.id) }), "a missed call");
  return { ok: true as const, textedBack, enquiryId: enquiry.id };
}
