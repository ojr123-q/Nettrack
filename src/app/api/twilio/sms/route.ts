/**
 * Twilio calls this when someone texts a supplier's Nettrack number.
 * In Twilio: Phone Numbers → (the number) → Messaging → "A message comes in"
 * → Webhook → https://YOUR-SITE/api/twilio/sms (HTTP POST).
 */
import { env } from "@/lib/env";
import { errorText, logEvent } from "@/lib/log";
import { handleInboundSms } from "@/lib/sms/inbound-sms";
import { readTwilioWebhook, twiml } from "@/lib/sms/twilio";

export async function POST(request: Request) {
  if (!env.twilioAuthToken) return new Response("Texts aren't set up (no TWILIO_AUTH_TOKEN)", { status: 503 });
  // Only accept genuine requests from Twilio (they're signed with your Auth Token).
  const params = await readTwilioWebhook(request, "/api/twilio/sms");
  if (!params) {
    await logEvent("warning", "sms", "Rejected a text webhook with a bad signature (check APP_URL matches the address in Twilio)");
    return new Response("Invalid signature", { status: 403 });
  }
  try {
    await handleInboundSms({
      to: params.To ?? "",
      from: params.From ?? "",
      body: params.Body ?? "",
      sid: params.MessageSid ?? params.SmsSid ?? "",
    });
  } catch (e) {
    await logEvent("error", "sms", `Could not handle an incoming text: ${errorText(e)}`);
    return new Response("Error", { status: 500 });
  }
  // An empty reply means "don't send any automatic text back".
  return twiml();
}
