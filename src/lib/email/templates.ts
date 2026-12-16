/**
 * What the emails look like.
 *
 * Emails to couples are deliberately plain: they should look like a personal
 * email from the supplier, not a newsletter (that also helps avoid spam folders).
 * Emails to suppliers have big, thumb-friendly buttons for phones.
 */
import { formatWeddingDate, type Client, type Enquiry } from "../types";

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Plain text -> simple HTML paragraphs, with web links made clickable. */
export function textToHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((para) => {
      const safe = escapeHtml(para).replace(
        /(https?:\/\/[^\s<]+[^\s<.,!?;:)])/g,
        '<a href="$1" style="color:#7c3aed">$1</a>',
      );
      return `<p style="margin:0 0 14px">${safe.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
}

/** The supplier's signature block (added after the AI's sign-off). */
export function signature(client: Client): string {
  if (client.email_signature?.trim()) return client.email_signature.trim();
  return [client.business_name, client.phone, client.website].filter(Boolean).join("\n");
}

/** An email to a couple, written in the supplier's voice. */
export function coupleEmail(client: Client, body: string, unsubscribeUrl: string | null) {
  const sig = signature(client);
  const footerText = unsubscribeUrl
    ? `\n\n—\nYou're receiving this because you enquired with ${client.business_name}. Don't want any more follow-up emails? ${unsubscribeUrl}`
    : "";
  const text = `${body.trim()}\n\n${sig}${footerText}`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:560px">
${textToHtml(body)}
<p style="margin:18px 0 0;color:#555;font-size:13px">${escapeHtml(sig).replace(/\n/g, "<br>")}</p>
${
  unsubscribeUrl
    ? `<p style="margin:28px 0 0;color:#999;font-size:11px">You're receiving this because you enquired with ${escapeHtml(client.business_name)}. <a href="${unsubscribeUrl}" style="color:#999">Stop follow-up emails</a></p>`
    : ""
}</div>`;
  return { text, html };
}

function button(href: string, label: string, colour: string) {
  return `<a href="${href}" style="display:block;text-align:center;background:${colour};color:#fff;text-decoration:none;font-weight:bold;font-size:17px;padding:16px;border-radius:10px;margin:0 0 10px">${label}</a>`;
}

function enquirySummary(e: Enquiry): string {
  return [
    `Couple: ${e.couple_name ?? "unknown"}`,
    `Wedding date: ${formatWeddingDate(e.wedding_date)}`,
    `Venue: ${e.venue ?? "not given"}`,
    e.guest_count ? `Guests: ${e.guest_count}` : null,
    e.budget ? `Budget: ${e.budget}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/** "Approve this reply?" email to the supplier, with phone-friendly buttons. */
export function approvalEmail(opts: {
  client: Client;
  enquiry: Enquiry;
  draft: string;
  flags: string[];
  isFollowUp: boolean;
  links: { approve: string; edit: string; reject: string };
}) {
  const { client, enquiry, draft, flags, links } = opts;
  const what = opts.isFollowUp ? "follow-up" : "reply";
  const subject = `${opts.isFollowUp ? "Follow-up ready" : "New enquiry"}: ${enquiry.couple_name ?? "a couple"} – approve ${what}?`;
  const warn = flags.length
    ? `⚠ Please check: ${flags.join("; ")}\n\n`
    : "";
  const text = `Hi ${client.sign_off_name},\n\n${opts.isFollowUp ? "A follow-up is ready to send" : "You've got a new enquiry, and a reply is ready to send"}.\n\n${enquirySummary(enquiry)}\n\nTheir message:\n${enquiry.message ?? "(none)"}\n\n${warn}Suggested ${what}:\n----\n${draft}\n----\n\nApprove and send: ${links.approve}\nEdit first: ${links.edit}\nDon't send: ${links.reject}\n\nThese links work for 72 hours.`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:520px;margin:0 auto">
<p>Hi ${escapeHtml(client.sign_off_name)},</p>
<p>${opts.isFollowUp ? "A follow-up is ready to send" : "<strong>You've got a new enquiry</strong>, and a reply is ready to send"}.</p>
<div style="background:#f5f3ff;border-radius:10px;padding:14px;margin:0 0 14px;font-size:14px">${escapeHtml(enquirySummary(enquiry)).replace(/\n/g, "<br>")}</div>
${enquiry.message ? `<p style="font-size:14px;color:#555"><em>"${escapeHtml(enquiry.message.slice(0, 600))}"</em></p>` : ""}
${flags.length ? `<div style="background:#fef3c7;border-radius:10px;padding:12px;margin:0 0 14px;font-size:14px">⚠ <strong>Please check:</strong> ${escapeHtml(flags.join("; "))}</div>` : ""}
<p style="margin:0 0 6px;font-weight:bold">Suggested ${what}:</p>
<div style="border:1px solid #ddd;border-radius:10px;padding:14px;margin:0 0 18px;font-size:14px">${textToHtml(draft)}</div>
${button(links.approve, "✓ Approve &amp; send", "#16a34a")}
${button(links.edit, "✎ Edit first", "#7c3aed")}
${button(links.reject, "✕ Don't send", "#6b7280")}
<p style="color:#999;font-size:12px">These buttons work for 72 hours. You can also approve from your dashboard.</p>
</div>`;
  return { subject, text, html };
}

/** When a couple replies, pass their reply on to the supplier's normal inbox. */
export function coupleReplyForward(client: Client, enquiry: Enquiry, replyText: string) {
  const subject = `${enquiry.couple_name ?? "A couple"} replied to you`;
  const text = `Hi ${client.sign_off_name},\n\n${enquiry.couple_name ?? "The couple"} replied. Automatic follow-ups for them have stopped.\nJust hit Reply to answer them directly.\n\n${enquirySummary(enquiry)}\n\nTheir reply:\n----\n${replyText.trim()}\n----`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:520px">
<p>Hi ${escapeHtml(client.sign_off_name)},</p>
<p><strong>${escapeHtml(enquiry.couple_name ?? "The couple")} replied.</strong> Automatic follow-ups for them have stopped. Just hit <strong>Reply</strong> to answer them directly.</p>
<div style="background:#f5f3ff;border-radius:10px;padding:14px;margin:0 0 14px;font-size:14px">${escapeHtml(enquirySummary(enquiry)).replace(/\n/g, "<br>")}</div>
<div style="border-left:3px solid #7c3aed;padding:4px 14px">${textToHtml(replyText)}</div>
</div>`;
  return { subject, text, html };
}

/** Strip HTML to readable text (used for incoming emails that have no text part). */
export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|h\d|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Cut the quoted older email out of a reply ("On Tue, Dave wrote: ..."). */
export function stripQuotedReply(text: string): string {
  const markers = [/^On .+wrote:\s*$/m, /^-{2,}\s*Original Message\s*-{2,}/im, /^From: .+$/m, /^>.*$/m];
  let cut = text.length;
  for (const m of markers) {
    const idx = text.search(m);
    if (idx > 0 && idx < cut) cut = idx;
  }
  return text.slice(0, cut).trim() || text.trim();
}
