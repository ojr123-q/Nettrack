/**
 * Emails arriving at our receiving domain (via a Resend webhook).
 *
 *   reply+<code>@<inbound domain>  → a couple replied to one of our emails
 *   <client-slug>@<inbound domain> → a supplier forwarded an enquiry to us
 */
import "server-only";
import { after } from "next/server";
import { extractEnquiry } from "./ai/claude";
import { createEnquiry, handleCoupleReply, normaliseEmail, runDueWork } from "./engine";
import { htmlToText, stripQuotedReply } from "./email/templates";
import { resend } from "./email/send";
import { env } from "./env";
import { errorText, logEvent } from "./log";
import { adminDb } from "./supabase/admin";
import type { Client } from "./types";

/** Wedding platforms whose notification emails we trust when auto-forwarded. */
const TRUSTED_PLATFORM_DOMAINS = [
  "hitched.co.uk", "bridebook.com", "bridebook.co.uk", "facebookmail.com", "facebook.com",
  "instagram.com", "weddingwire.com", "guidesforbrides.co.uk", "confetti.co.uk", "squarespace.info",
  "wix.com", "wixforms.com", "typeform.com", "jotform.com",
];

/** Pull "jo@x.com" out of "Jo Bloggs <jo@x.com>" */
export function bareAddress(from: string): string {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

export async function handleInboundEmail(emailId: string, recipients: string[]) {
  const domain = env.inboundDomain;
  if (!domain) throw new Error("EMAIL_INBOUND_DOMAIN is not set.");
  const ours = [...new Set(recipients.map(bareAddress))].filter((r) => r.endsWith(`@${domain}`));
  if (ours.length === 0) return { handled: 0 };

  const { data: email, error } = await resend().emails.receiving.get(emailId);
  if (error || !email) throw new Error(`Could not fetch the email from Resend: ${error?.message}`);
  const text = email.text?.trim() || htmlToText(email.html ?? "");
  const from = bareAddress(email.from);

  let handled = 0;
  for (const address of ours) {
    const local = address.split("@")[0];
    if (local.startsWith("reply+")) {
      await handleCoupleReply({
        replyToken: local.slice("reply+".length),
        fromEmail: from,
        text: stripQuotedReply(text),
        providerId: emailId,
      });
      handled++;
    } else {
      await handleForwardedEnquiry({ slug: local, emailId, from, subject: email.subject ?? "", text });
      handled++;
    }
  }
  return { handled };
}

async function handleForwardedEnquiry(opts: { slug: string; emailId: string; from: string; subject: string; text: string }) {
  const db = adminDb();
  const { data } = await db.from("clients").select("*").eq("slug", opts.slug).maybeSingle();
  if (!data) {
    await logEvent("warning", "inbound", `Email sent to an unknown forwarding address (${opts.slug}@…)`, { from: opts.from });
    return;
  }
  const client = data as Client;

  // Is it from the supplier themselves, or a known wedding platform?
  const supplierEmails = [client.contact_email, client.login_email].filter(Boolean).map((e) => e!.toLowerCase());
  const fromDomain = opts.from.split("@")[1] ?? "";
  const trusted =
    supplierEmails.includes(opts.from) ||
    TRUSTED_PLATFORM_DOMAINS.some((d) => fromDomain === d || fromDomain.endsWith(`.${d}`));

  let details;
  try {
    details = await extractEnquiry(`From: ${opts.from}\nSubject: ${opts.subject}\n\n${opts.text}`);
  } catch (e) {
    // Still save it so the lead isn't lost; a human can fill in the details.
    await logEvent("error", "inbound", `Could not read a forwarded enquiry: ${errorText(e)}`, { email_id: opts.emailId }, client.id);
    details = null;
  }
  if (details && !details.is_enquiry) {
    await logEvent("info", "inbound", `Ignored a forwarded email that isn't an enquiry: "${opts.subject.slice(0, 80)}"`, {}, client.id);
    return;
  }

  // Never "reply" to the supplier themselves by mistake.
  let coupleEmail = normaliseEmail(details?.email);
  if (coupleEmail && supplierEmails.includes(coupleEmail)) coupleEmail = null;

  const notes: string[] = [];
  if (!details) notes.push("The AI couldn't read this email – please check it and reply yourself.");
  if (!trusted) notes.push(`Forwarded from an unrecognised sender (${opts.from}) – check before replying.`);

  try {
    const { enquiry, queued } = await createEnquiry(
      client.id,
      {
        source: "email",
        sourceRef: opts.emailId,
        couple_name: details?.couple_name,
        email: coupleEmail,
        phone: details?.phone,
        wedding_date: details?.wedding_date && /^\d{4}-\d{2}-\d{2}$/.test(details.wedding_date) ? details.wedding_date : null,
        venue: details?.venue,
        guest_count: details?.guest_count,
        budget: details?.budget,
        message: details?.message ?? opts.text.slice(0, 4000),
        original_email: `From: ${opts.from}\nSubject: ${opts.subject}\n\n${opts.text}`.slice(0, 50000),
        needs_attention: notes.length ? notes.join(" ") : null,
      },
      "system:inbound-email",
    );
    if (queued) after(() => runDueWork({ onlyEnquiryId: enquiry.id }).catch(console.error));
  } catch (e) {
    if (/duplicate key/i.test(errorText(e))) return; // same email delivered twice
    throw e;
  }
}
