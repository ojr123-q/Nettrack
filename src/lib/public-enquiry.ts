/**
 * A couple submitting the website enquiry form (or a custom form posting JSON).
 * Includes simple spam protection:
 *   - a hidden "honeypot" field that only robots fill in
 *   - forms submitted less than 3 seconds after loading are ignored (robots are fast)
 *   - at most 3 enquiries per email address per hour for one supplier
 */
import "server-only";
import { after } from "next/server";
import { createEnquiry, runDueWork } from "./engine";
import { EnquiryInput, firstError } from "./enquiry-input";
import { errorText, logEvent } from "./log";
import { adminDb } from "./supabase/admin";

export type PublicResult = { ok: true } | { ok: false; error: string };

export async function submitPublicEnquiry(slug: string, raw: Record<string, unknown>): Promise<PublicResult> {
  // Spam checks: pretend success so robots learn nothing.
  if (raw.website_url) return { ok: true };
  const loadedAt = Number(raw.t);
  if (Number.isFinite(loadedAt) && Date.now() - loadedAt < 3000) return { ok: true };

  const parsed = EnquiryInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const db = adminDb();
  const { data: client } = await db.from("clients").select("id").eq("slug", slug).maybeSingle();
  if (!client) return { ok: false, error: "This enquiry form isn't set up correctly. Please contact the supplier directly." };

  const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
  const { count } = await db
    .from("enquiries").select("id", { count: "exact", head: true })
    .eq("client_id", client.id).eq("email", parsed.data.email).gte("received_at", hourAgo);
  if ((count ?? 0) >= 3) return { ok: true };

  try {
    const { enquiry, queued } = await createEnquiry(client.id, { ...parsed.data, source: "form" }, "couple");
    // Write and send the reply straight after responding to the couple.
    if (queued) after(() => runDueWork({ onlyEnquiryId: enquiry.id }).catch(console.error));
    return { ok: true };
  } catch (e) {
    await logEvent("error", "form", `Website form failed: ${errorText(e)}`, { slug }, client.id);
    return { ok: false, error: "Sorry, something went wrong. Please try again in a minute." };
  }
}
