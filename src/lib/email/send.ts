/**
 * Sending email through Resend.
 *
 * Two safety switches:
 *  - TEST_MODE=true (the default): EVERY email goes to TEST_EMAIL instead of the
 *    real person. The subject shows who it would have gone to.
 *  - No RESEND_API_KEY: nothing is sent at all; the email is printed in the
 *    terminal ("dry run"). Useful on your laptop.
 */
import "server-only";
import crypto from "node:crypto";
import { Resend } from "resend";
import { env } from "../env";

let _resend: Resend | null = null;
export function resend(): Resend {
  if (!env.resendKey) throw new Error("RESEND_API_KEY is not set.");
  _resend ??= new Resend(env.resendKey);
  return _resend;
}

export type OutgoingEmail = {
  to: string;
  fromName: string;
  /** The part before the @ when you have your own domain, e.g. "daves-discos". */
  fromLocalPart?: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
};

export type SendResult = { id: string; deliveredTo: string; dryRun: boolean };

/** Remove characters that would break an email "From" name. */
function cleanName(name: string): string {
  return name.replace(/["<>\r\n]/g, "").slice(0, 70);
}

export function fromAddress(fromName: string, localPart = "hello"): string {
  const name = cleanName(fromName);
  if (env.sendDomain) return `"${name}" <${localPart}@${env.sendDomain}>`;
  // No domain yet: Resend's shared test sender (only delivers to your own Resend account email).
  return `"${name}" <onboarding@resend.dev>`;
}

export async function sendEmail(email: OutgoingEmail): Promise<SendResult> {
  let to = email.to;
  let subject = email.subject;
  if (env.testMode) {
    if (!env.testEmail) throw new Error("TEST_MODE is on but TEST_EMAIL is empty.");
    subject = `[TEST → ${email.to}] ${email.subject}`;
    to = env.testEmail;
  }

  if (!env.resendKey) {
    const id = `dryrun_${crypto.randomUUID()}`;
    console.log(
      `\n===== DRY RUN EMAIL (no RESEND_API_KEY) =====\nTo: ${to}\nFrom: ${fromAddress(email.fromName, email.fromLocalPart)}\nReply-To: ${email.replyTo ?? "-"}\nSubject: ${subject}\n\n${email.text}\n=============================================\n`,
    );
    return { id, deliveredTo: to, dryRun: true };
  }

  const { data, error } = await resend().emails.send({
    from: fromAddress(email.fromName, email.fromLocalPart),
    to,
    subject,
    text: email.text,
    html: email.html,
    replyTo: email.replyTo,
    headers: email.headers,
  });
  if (error || !data) {
    throw new Error(`Email provider error: ${error?.message ?? "unknown error"}`);
  }
  return { id: data.id, deliveredTo: to, dryRun: false };
}
