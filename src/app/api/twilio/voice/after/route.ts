/**
 * Twilio calls this after ringing the supplier's own phone (see ../route.ts).
 * If they answered, there's nothing to do. Otherwise it's a missed call.
 */
import { env } from "@/lib/env";
import { logEvent } from "@/lib/log";
import { clientByNumber } from "@/lib/sms/inbound-sms";
import { readTwilioWebhook, twiml } from "@/lib/sms/twilio";
import { missedCallResponse } from "@/lib/sms/missed-call-response";

export async function POST(request: Request) {
  if (!env.twilioAuthToken) return new Response("Calls aren't set up", { status: 503 });
  const params = await readTwilioWebhook(request, "/api/twilio/voice/after");
  if (!params) {
    await logEvent("warning", "calls", "Rejected a call webhook with a bad signature");
    return new Response("Invalid signature", { status: 403 });
  }
  // completed = they picked up and talked. Anything else (no-answer, busy, failed) = missed.
  if (params.DialCallStatus === "completed") return twiml("<Hangup/>");
  const client = await clientByNumber(params.To ?? params.Called ?? "");
  if (!client) return twiml("<Hangup/>");
  return missedCallResponse(client, params.From ?? "", params.CallSid ?? "");
}
