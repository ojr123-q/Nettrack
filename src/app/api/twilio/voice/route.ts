/**
 * Twilio calls this when someone rings a supplier's Nettrack number.
 * In Twilio: Phone Numbers → (the number) → Voice → "A call comes in"
 * → Webhook → https://YOUR-SITE/api/twilio/voice (HTTP POST).
 *
 * Two ways a supplier can use it (see README → Twilio):
 *  A) "Forward to my phone" is filled in: we ring their phone for 20 seconds;
 *     if they don't answer, it's a missed call (handled in ./after).
 *  B) It's left empty: their own mobile diverts unanswered calls to this
 *     number, so every call that reaches us is already a missed call.
 */
import { env } from "@/lib/env";
import { logEvent } from "@/lib/log";
import { isWithheld } from "@/lib/phone";
import { clientByNumber } from "@/lib/sms/inbound-sms";
import { missedCallResponse } from "@/lib/sms/missed-call-response";
import { readTwilioWebhook, say, twiml, xmlEscape } from "@/lib/sms/twilio";

/** How long we ring the supplier's phone. Keep it shorter than their voicemail kicks in. */
const RING_SECONDS = 20;

export async function POST(request: Request) {
  if (!env.twilioAuthToken) return new Response("Calls aren't set up (no TWILIO_AUTH_TOKEN)", { status: 503 });
  const params = await readTwilioWebhook(request, "/api/twilio/voice");
  if (!params) {
    await logEvent("warning", "calls", "Rejected a call webhook with a bad signature (check APP_URL matches the address in Twilio)");
    return new Response("Invalid signature", { status: 403 });
  }
  const client = await clientByNumber(params.To ?? params.Called ?? "");
  if (!client) return twiml(`${say("Sorry, this number isn't in use.")}<Hangup/>`);

  const from = params.From ?? "";
  if (client.forward_to_phone) {
    // Ring the supplier, showing the caller's number. If they don't answer, Twilio calls ./after.
    const callerId = isWithheld(from) ? "" : ` callerId="${xmlEscape(from)}"`;
    return twiml(
      `<Dial timeout="${RING_SECONDS}" action="${xmlEscape(`${env.appUrl}/api/twilio/voice/after`)}" method="POST"${callerId}>` +
      `<Number>${xmlEscape(client.forward_to_phone)}</Number></Dial>`,
    );
  }
  // Already missed (their phone diverted it here).
  return missedCallResponse(client, from, params.CallSid ?? "");
}
