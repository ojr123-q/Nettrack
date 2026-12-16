/**
 * Resend calls this address whenever an email arrives at our receiving domain.
 * Set it up in Resend → Webhooks → event "email.received" (see README).
 */
import { resend } from "@/lib/email/send";
import { env } from "@/lib/env";
import { handleInboundEmail } from "@/lib/inbound";
import { errorText, logEvent } from "@/lib/log";

export async function POST(request: Request) {
  const payload = await request.text();
  if (!env.resendWebhookSecret) {
    return Response.json({ error: "RESEND_WEBHOOK_SECRET is not set" }, { status: 500 });
  }
  let event;
  try {
    // Proves the request really came from Resend (signed with your webhook secret).
    event = resend().webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: env.resendWebhookSecret,
    });
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }
  if (event.type !== "email.received") return Response.json({ ignored: event.type });

  try {
    const result = await handleInboundEmail(event.data.email_id, [...event.data.to, ...(event.data.received_for ?? [])]);
    return Response.json(result);
  } catch (e) {
    await logEvent("error", "inbound", `Failed to handle an incoming email: ${errorText(e)}`, { email_id: event.data.email_id });
    // A 500 tells Resend to try again later.
    return Response.json({ error: errorText(e) }, { status: 500 });
  }
}
