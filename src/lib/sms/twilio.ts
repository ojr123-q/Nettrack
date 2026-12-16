/**
 * Talking to Twilio: sending texts and checking its webhooks are genuine.
 *
 * Same two safety switches as email:
 *  - TEST_MODE=true (the default): EVERY text goes to TEST_PHONE instead of
 *    the real person (or is just printed if TEST_PHONE is empty).
 *  - No TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN: nothing is sent; the text is
 *    printed in the terminal ("dry run").
 *
 * We call Twilio's web API directly with fetch(), so there's no extra library.
 */
import "server-only";
import crypto from "node:crypto";
import { env } from "../env";

export type SmsResult = { id: string; deliveredTo: string; dryRun: boolean };

export async function sendSms(opts: { to: string; from: string; body: string }): Promise<SmsResult> {
  let to = opts.to;
  let body = opts.body;
  let dryRun = !env.twilioConfigured;
  if (env.testMode) {
    body = `[TEST → ${opts.to}] ${opts.body}`;
    if (env.testPhone) to = env.testPhone;
    else dryRun = true; // test mode with no test phone: never text a real person
  }

  if (dryRun) {
    const id = `dryrun_${crypto.randomUUID()}`;
    console.log(`\n===== DRY RUN TEXT =====\nTo: ${to}\nFrom: ${opts.from}\n\n${body}\n========================\n`);
    return { id, deliveredTo: to, dryRun: true };
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilioAccountSid)}/Messages.json`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, From: opts.from, Body: body }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
  if (!res.ok || !data.sid) {
    // e.g. code 21610 = this person replied STOP to the number before
    throw new Error(`Text provider error${data.code ? ` ${data.code}` : ""}: ${data.message ?? res.statusText}`);
  }
  return { id: data.sid, deliveredTo: to, dryRun: false };
}

/**
 * Twilio signs every webhook: HMAC-SHA1 (using your Auth Token) of the full
 * URL followed by each form field name and value, sorted by name.
 * https://www.twilio.com/docs/usage/webhooks/webhooks-security
 */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = Object.keys(params).sort().reduce((acc, k) => acc + k + params[k], url);
  return crypto.createHmac("sha1", authToken).update(Buffer.from(data, "utf8")).digest("base64");
}

export function verifyTwilioSignature(
  authToken: string, url: string, params: Record<string, string>, signature: string | null,
): boolean {
  if (!authToken || !signature) return false;
  const expected = Buffer.from(twilioSignature(authToken, url, params));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

/** Read a Twilio webhook and check its signature. Returns the fields, or null if it's not genuine. */
export async function readTwilioWebhook(request: Request, path: string): Promise<Record<string, string> | null> {
  const form = await request.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") params[k] = v;
  // Twilio signs the exact address you typed into its console, which is APP_URL + path.
  const search = new URL(request.url).search;
  const url = `${env.appUrl}${path}${search}`;
  return verifyTwilioSignature(env.twilioAuthToken, url, params, request.headers.get("x-twilio-signature"))
    ? params
    : null;
}

// ----- TwiML: the little XML replies that tell Twilio what to do on a call -----
export function xmlEscape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
export function twiml(inner = ""): Response {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`, {
    headers: { "Content-Type": "text/xml" },
  });
}
export function say(text: string): string {
  return `<Say language="en-GB" voice="alice">${xmlEscape(text)}</Say>`;
}
