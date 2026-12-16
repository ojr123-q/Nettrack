/**
 * The SAFETY CHECKER.
 *
 * Claude is told the rules, but we never just trust it. Every draft is
 * checked here before it can be sent automatically. If a draft breaks a
 * "hard" rule it is held back for a human to approve, even in Auto-send mode.
 *
 * This file is plain logic (no AI, no database) so it is fully tested.
 */
import type { Client } from "../types";

export const HARD_FLAGS = [
  "too_long", // over 150 words
  "unknown_price", // a £ amount that isn't in the supplier's profile
  "price_not_allowed", // supplier said "don't share prices" but a price appeared
  "mentions_discount", // offers/discounts the supplier never mentioned
  "claims_availability", // says the date is free (only the supplier can confirm that)
  "placeholder", // left-over template text like [Name] or {{date}}
  "empty", // nothing written
] as const;
export const SOFT_FLAGS = ["emoji", "american_spelling"] as const;
export type Flag = (typeof HARD_FLAGS)[number] | (typeof SOFT_FLAGS)[number];

export const FLAG_LABELS: Record<Flag, string> = {
  too_long: "Longer than 150 words",
  unknown_price: "Mentions a price that isn't in the profile",
  price_not_allowed: "Mentions a price, but this supplier doesn't share prices by email",
  mentions_discount: "Mentions a discount or special offer",
  claims_availability: "Seems to confirm the date is available",
  placeholder: "Contains unfinished placeholder text",
  empty: "The draft is empty",
  emoji: "Uses emojis (the supplier's style doesn't)",
  american_spelling: "Uses American spelling",
};

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const EMOJI = /\p{Extended_Pictographic}/u;
const AMERICAN = /\b(color|colors|favorite|favorites|organize|organized|center|centers|honor|jewelry|traveling|personalized|customized|realize|realized|catalog)\b/i;
const DISCOUNT = /\b(discount|discounted|special offer|% off|percent off|money off|deal|promo|promotion|cheaper rate|reduced rate)\b/i;
const AVAILABILITY_CLAIM =
  /\b(good news[,!]? (we|i)('re| are| am)? ?(free|available)|(your|the) date is (still )?(free|available|open)|(we|i)('re| are| am) (free|available) (on|for) (your|the)|you'?re in luck|(we|i) can confirm (we|i)('re| are| am)? ?(free|available))/i;
const PLACEHOLDER = /(\[[A-Z][A-Za-z ]{1,25}\]|\{\{.*?\}\}|<insert|XX\/XX)/;

/** Every number written next to a £ sign, e.g. "£1,250" -> 1250, "£95.50" -> 95.5 */
export function poundAmounts(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/£\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(\s?k\b)?/gi)) {
    let n = Number(m[1].replace(/,/g, "")) + (m[2] ? Number(`0.${m[2]}`) : 0);
    if (m[3]) n *= 1000;
    out.push(n);
  }
  return out;
}

/** All the money amounts the supplier has written anywhere in their profile. */
export function allowedAmounts(client: Pick<Client, "packages" | "deposit_info" | "booking_process" | "faqs">): Set<number> {
  const allowed = new Set<number>();
  for (const p of client.packages ?? []) {
    if (p.price_from != null) allowed.add(Number(p.price_from));
    for (const n of poundAmounts(p.includes ?? "")) allowed.add(n);
  }
  const text = [
    client.deposit_info ?? "",
    client.booking_process ?? "",
    ...(client.faqs ?? []).map((f) => `${f.q} ${f.a}`),
  ].join("\n");
  for (const n of poundAmounts(text)) allowed.add(n);
  return allowed;
}

/** The supplier's own text, used to check whether they themselves talk about offers/emojis. */
function profileText(client: Pick<Client, "packages" | "deposit_info" | "booking_process" | "faqs">) {
  return [
    ...(client.packages ?? []).map((p) => `${p.name} ${p.includes}`),
    client.deposit_info ?? "",
    client.booking_process ?? "",
    ...(client.faqs ?? []).map((f) => `${f.q} ${f.a}`),
  ].join("\n");
}

export type CheckableClient = Pick<
  Client, "packages" | "deposit_info" | "booking_process" | "faqs" | "share_prices" | "tone_examples"
>;

/**
 * Check a draft. `maxWords` is 150 for first replies (follow-ups use 100).
 * The sign-off name and email signature are added later, so they don't count.
 */
export function checkDraft(body: string, client: CheckableClient, maxWords = 150): Flag[] {
  const flags = new Set<Flag>();
  const text = body ?? "";
  if (!text.trim()) return ["empty"];

  if (wordCount(text) > maxWords) flags.add("too_long");

  const amounts = poundAmounts(text);
  if (amounts.length > 0) {
    if (!client.share_prices) flags.add("price_not_allowed");
    const allowed = allowedAmounts(client);
    if (amounts.some((a) => !allowed.has(a))) flags.add("unknown_price");
  }

  if (DISCOUNT.test(text) && !DISCOUNT.test(profileText(client))) flags.add("mentions_discount");
  if (AVAILABILITY_CLAIM.test(text)) flags.add("claims_availability");
  if (PLACEHOLDER.test(text)) flags.add("placeholder");

  const supplierUsesEmoji = (client.tone_examples ?? []).some((t) => EMOJI.test(t));
  if (!supplierUsesEmoji && EMOJI.test(text)) flags.add("emoji");
  if (AMERICAN.test(text)) flags.add("american_spelling");

  return [...flags];
}

export function hasHardFlag(flags: string[]): boolean {
  return flags.some((f) => (HARD_FLAGS as readonly string[]).includes(f));
}
