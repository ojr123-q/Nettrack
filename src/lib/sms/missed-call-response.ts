/** What the caller hears after a missed call, plus kicking off the text-back (shared by both call webhooks). */
import "server-only";
import { after } from "next/server";
import { errorText, logEvent } from "../log";
import { ukMobile } from "../phone";
import type { Client } from "../types";
import { handleMissedCall } from "./inbound-sms";
import { smsBlockedReason } from "./texts";
import { say, twiml } from "./twilio";

/** Tell the caller what happens next, then deal with it once we've answered Twilio. */
export function missedCallResponse(client: Client, from: string, callSid: string): Response {
  after(async () => {
    try {
      await handleMissedCall({ client, from, callSid });
    } catch (e) {
      await logEvent("error", "calls", `Could not handle a missed call: ${errorText(e)}`, {}, client.id);
    }
  });
  const willText = !smsBlockedReason(client) && !!ukMobile(from);
  return twiml(
    say(
      willText
        ? `Sorry, ${client.business_name} can't take your call right now. We'll send you a text in a moment.`
        : `Sorry, ${client.business_name} can't take your call right now. Please try again a little later.`,
    ) + "<Hangup/>",
  );
}
