/**
 * Turning the onboarding form's text boxes into tidy data (and back again).
 *
 * To keep onboarding quick, packages, FAQs and past replies are typed into
 * plain text boxes using a simple format:
 *
 *   Packages, one per line:   Gold | 895 | 6 hours, lighting, MC
 *   FAQs, a blank line between each:   Q: Do you travel?
 *                                       A: Yes, anywhere in the West Midlands.
 *   Past replies: separate each one with a line containing just ---
 */
import { BUSINESS_TYPES, type Client, type Faq, type Package } from "./types";

export function parsePackages(text: string): Package[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, price, ...rest] = line.split("|").map((s) => s.trim());
      const n = Number((price ?? "").replace(/[£,\s]/g, ""));
      return {
        name: name || "Package",
        price_from: price && Number.isFinite(n) && n > 0 ? n : null,
        includes: rest.join(" | "),
      };
    });
}
export function packagesToText(p: Package[]): string {
  return p.map((x) => `${x.name} | ${x.price_from ?? ""} | ${x.includes}`).join("\n");
}

export function parseFaqs(text: string): Faq[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => {
      const q = block.match(/Q:\s*([\s\S]*?)(?=\n\s*A:|$)/i)?.[1]?.trim();
      const a = block.match(/A:\s*([\s\S]*)$/i)?.[1]?.trim();
      return q && a ? { q, a } : null;
    })
    .filter((x): x is Faq => x !== null);
}
export function faqsToText(f: Faq[]): string {
  return f.map((x) => `Q: ${x.q}\nA: ${x.a}`).join("\n\n");
}

export function parseToneExamples(text: string): string[] {
  return text
    .split(/^\s*---\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}
export function toneExamplesToText(t: string[]): string {
  return t.join("\n---\n");
}

export function parseFollowupDays(text: string): number[] {
  const days = text
    .split(/[,\s]+/)
    .map((s) => Number(s))
    .filter((n) => Number.isInteger(n) && n > 0 && n <= 90);
  const unique = [...new Set(days)].sort((a, b) => a - b);
  return unique.length ? unique.slice(0, 8) : [2, 5, 10, 21];
}

/** "Dave's Discos!" -> "daves-discos" (used in the forwarding email address) */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "client";
}

const s = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

/**
 * Read the whole onboarding form. Returns either the data or a list of
 * plain-English problems to show the person filling it in.
 */
export function readClientForm(form: FormData): { data: Partial<Client>; errors: string[] } {
  const errors: string[] = [];
  const business_name = s(form, "business_name");
  const business_type = s(form, "business_type");
  const sign_off_name = s(form, "sign_off_name");
  const contact_email = s(form, "contact_email")?.toLowerCase() ?? null;
  const login_email = s(form, "login_email")?.toLowerCase() ?? null;
  const emailOk = (e: string | null) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  if (!business_name) errors.push("Business name is required.");
  if (!business_type || !(business_type in BUSINESS_TYPES)) errors.push("Choose a business type.");
  if (!sign_off_name) errors.push("Sign-off name is required (e.g. Dave).");
  if (!contact_email || !emailOk(contact_email)) errors.push("A valid contact email is required.");
  if (!emailOk(login_email)) errors.push("Login email doesn't look right.");

  const reviewDelay = Number(s(form, "review_delay_days") ?? 7);
  const baseline = s(form, "baseline_reply_hours");
  const data: Partial<Client> = {
    business_name: business_name ?? "",
    business_type: business_type as Client["business_type"],
    area_covered: s(form, "area_covered"),
    website: s(form, "website"),
    instagram: s(form, "instagram"),
    packages: parsePackages(s(form, "packages") ?? ""),
    share_prices: form.get("share_prices") === "on",
    deposit_info: s(form, "deposit_info"),
    booking_process: s(form, "booking_process"),
    tone_examples: parseToneExamples(s(form, "tone_examples") ?? ""),
    faqs: parseFaqs(s(form, "faqs") ?? ""),
    availability_mode: s(form, "calendar_link") ? "calendar_link" : "check_with_me",
    calendar_link: s(form, "calendar_link"),
    booking_link: s(form, "booking_link"),
    contract_link: s(form, "contract_link"),
    sign_off_name: sign_off_name ?? "",
    phone: s(form, "phone"),
    email_signature: s(form, "email_signature"),
    contact_email: contact_email ?? "",
    login_email,
    reply_mode: form.get("reply_mode") === "auto" ? "auto" : "approve",
    followup_days: parseFollowupDays(s(form, "followup_days") ?? ""),
    followups_need_approval: form.get("followups_need_approval") === "on",
    google_review_link: s(form, "google_review_link"),
    review_delay_days: Number.isInteger(reviewDelay) && reviewDelay >= 0 && reviewDelay <= 60 ? reviewDelay : 7,
    baseline_reply_hours: baseline && Number.isFinite(Number(baseline)) ? Number(baseline) : null,
  };
  for (const url of ["website", "calendar_link", "booking_link", "contract_link", "google_review_link"] as const) {
    const v = data[url];
    if (v && !/^https?:\/\//i.test(v)) errors.push(`${url.replace(/_/g, " ")} must start with https://`);
  }
  if ((data.tone_examples ?? []).length < 1) {
    errors.push("Paste at least one real past reply (3–5 is best) so the AI can copy their style.");
  }
  return { data, errors };
}
