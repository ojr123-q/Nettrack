/**
 * Stripe calls this whenever something happens with a subscription or payment.
 * Set it up in Stripe → Developers → Webhooks (see README section on Stripe).
 * The signature check means only Stripe can call it.
 */
import { handleStripeEvent, verifyStripeEvent } from "@/lib/billing";
import { errorText, logEvent } from "@/lib/log";

export async function POST(request: Request) {
  const body = await request.text(); // must be the exact raw text for the signature check
  let event;
  try {
    event = verifyStripeEvent(body, request.headers.get("stripe-signature"));
  } catch (e) {
    await logEvent("warning", "stripe", `Rejected a webhook with a bad signature: ${errorText(e)}`);
    return Response.json({ error: "Bad signature" }, { status: 400 });
  }
  try {
    const outcome = await handleStripeEvent(event);
    return Response.json({ ok: true, outcome });
  } catch (e) {
    await logEvent("error", "stripe", `Could not handle Stripe event ${event.type}: ${errorText(e)}`, { event_id: event.id });
    // 500 tells Stripe to try again later.
    return Response.json({ error: errorText(e) }, { status: 500 });
  }
}
