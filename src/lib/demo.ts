/**
 * "Book a free demo" form on the landing page.
 * Saves the request, emails you, and (if DEMO_BOOKING_URL is set) offers
 * them your calendar link straight away. Same spam protection as the
 * enquiry form: a hidden honeypot field, a 3-second timer, and a limit per email.
 */
import "server-only";
import { sendEmail } from "./email/send";
import { escapeHtml } from "./email/templates";
import { DemoInput } from "./demo-input";
import { firstError } from "./enquiry-input";
import { env } from "./env";
import { errorText, logEvent } from "./log";
import { adminDb } from "./supabase/admin";
import { BUSINESS_TYPES } from "./types";

export type DemoResult = { ok: true; bookingUrl: string | null } | { ok: false; error: string };

export async function submitDemoRequest(raw: Record<string, unknown>): Promise<DemoResult> {
  const bookingUrl = env.demoBookingUrl || null;
  // Robots: pretend it worked.
  if (raw.website_url) return { ok: true, bookingUrl };
  const loadedAt = Number(raw.t);
  if (!Number.isFinite(loadedAt) || Date.now() - loadedAt < 3000) return { ok: true, bookingUrl };

  const parsed = DemoInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const d = parsed.data;

  const db = adminDb();
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db.from("demo_requests").select("id", { count: "exact", head: true })
    .eq("email", d.email).gte("created_at", dayAgo);
  if ((count ?? 0) >= 3) return { ok: true, bookingUrl };

  const { error } = await db.from("demo_requests").insert(d);
  if (error) {
    await logEvent("error", "demo", `Could not save a demo request: ${error.message}`);
    return { ok: false, error: "Sorry, something went wrong. Please email us instead." };
  }

  const type = d.business_type ? BUSINESS_TYPES[d.business_type as keyof typeof BUSINESS_TYPES] : "not given";
  const lines = [
    `Name: ${d.name}`, `Business: ${d.business_name} (${type})`, `Email: ${d.email}`,
    `Phone: ${d.phone ?? "not given"}`, "", d.message ?? "(no message)",
  ];
  try {
    await sendEmail({
      to: env.adminEmail,
      fromName: "Nettrack website",
      fromLocalPart: "demo",
      replyTo: d.email,
      subject: `Demo request: ${d.business_name}`,
      text: `${lines.join("\n")}\n\nJust hit Reply to answer them.`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${escapeHtml(lines.join("\n")).replace(/\n/g, "<br>")}<p>Just hit Reply to answer them.</p></div>`,
    });
  } catch (e) {
    // It's saved on your dashboard anyway.
    await logEvent("error", "demo", `Could not email you about a demo request: ${errorText(e)}`);
  }
  return { ok: true, bookingUrl };
}
