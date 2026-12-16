/**
 * Talking to Claude (Anthropic's AI).
 *
 *  - draftMessage(): writes a reply or follow-up in the supplier's voice,
 *    runs the safety checker, and retries once if a rule was broken.
 *  - extractEnquiry(): pulls the couple's details out of a forwarded email.
 *
 * Set AI_MOCK=true in .env.local to use simple built-in templates instead
 * (no cost, no API key needed). Handy for testing.
 */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { env } from "../env";
import { formatWeddingDate, type Client, type Enquiry } from "../types";
import { checkDraft, FLAG_LABELS, type Flag } from "./guardrails";
import { EXTRACT_SYSTEM, enquiryBlock, followUpSystem, initialReplySystem, retryNote } from "./prompts";

let _client: Anthropic | null = null;
export function anthropic(): Anthropic {
  if (!env.anthropicKey) {
    throw new Error("ANTHROPIC_API_KEY is not set. Add it to .env.local, or set AI_MOCK=true to test without AI.");
  }
  _client ??= new Anthropic({ apiKey: env.anthropicKey, timeout: 60_000, maxRetries: 2 });
  return _client;
}

/** One call to Claude that returns plain text. */
async function writeText(system: string, messages: Anthropic.Beta.BetaMessageParam[]): Promise<string> {
  const res = await anthropic().beta.messages.create({
    model: env.aiModel,
    max_tokens: 8000,
    system,
    messages,
    output_config: { effort: "medium" },
    // If the main model declines for safety reasons, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  if (res.stop_reason === "refusal") {
    throw new Error("The AI declined to write this message. Please write it by hand.");
  }
  const text = res.content
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("")
    .trim();
  if (!text) throw new Error("The AI returned an empty reply.");
  return text;
}

export type DraftKind = { type: "initial" } | { type: "follow_up"; step: number; total: number; closing: boolean; previous: string[] };

export type Draft = { subject: string; body: string; flags: Flag[] };

/** Write a message, check it, and retry once if it broke a rule. */
export async function draftMessage(client: Client, enquiry: Enquiry, kind: DraftKind): Promise<Draft> {
  const maxWords = kind.type === "initial" ? 150 : 100;
  const subject = subjectFor(client, enquiry, kind);

  if (env.aiMock) {
    const body = mockBody(client, enquiry, kind);
    return { subject, body, flags: checkDraft(body, client, maxWords) };
  }

  const system =
    kind.type === "initial" ? initialReplySystem(client) : followUpSystem(client, kind.step, kind.total, kind.closing);
  const userText =
    kind.type === "initial"
      ? `${enquiryBlock(enquiry)}\n\nWrite the reply now.`
      : `${enquiryBlock(enquiry)}\n\n<emails_already_sent>\n${kind.previous.join("\n---\n")}\n</emails_already_sent>\n\nWrite ${kind.closing ? "the closing message" : `follow-up ${kind.step}`} now.`;

  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: userText }];
  let body = await writeText(system, messages);
  let flags = checkDraft(body, client, maxWords);

  if (flags.length > 0) {
    // One retry, telling Claude exactly what was wrong.
    messages.push({ role: "assistant", content: body });
    messages.push({ role: "user", content: retryNote(flags.map((f) => FLAG_LABELS[f])) });
    body = await writeText(system, messages);
    flags = checkDraft(body, client, maxWords);
  }
  return { subject, body, flags };
}

function firstNames(enquiry: Enquiry): string {
  return (enquiry.couple_name ?? "").trim() || "there";
}

function subjectFor(client: Client, enquiry: Enquiry, kind: DraftKind): string {
  const base = `Your wedding enquiry with ${client.business_name}`;
  if (kind.type === "initial") return base;
  return `Re: ${base}`;
}

/** Simple, safe template text used when AI_MOCK=true. */
function mockBody(client: Client, enquiry: Enquiry, kind: DraftKind): string {
  const name = firstNames(enquiry);
  const when = enquiry.wedding_date ? ` on ${formatWeddingDate(enquiry.wedding_date)}` : "";
  const where = enquiry.venue ? ` at ${enquiry.venue}` : "";
  const next = client.booking_link
    ? `Would you like to book a quick call? You can pick a time here: ${client.booking_link}`
    : "Would you like to have a quick call this week? Just reply with a time that suits.";
  if (kind.type === "initial") {
    const price =
      client.share_prices && client.packages[0]?.price_from != null
        ? ` Our packages start from £${client.packages[0].price_from}.`
        : "";
    return `Hi ${name},\n\nThank you so much for getting in touch, and congratulations! Your wedding${when}${where} sounds lovely.\n\nI'll check the diary and confirm availability personally.${price}\n\n${next}\n\nBest wishes,\n${client.sign_off_name}`;
  }
  if (kind.closing) {
    return `Hi ${name},\n\nI haven't heard back, so I'll assume you've found the perfect fit and close your enquiry for now. I hope the planning is going brilliantly. If you'd still like to chat, just reply to this email.\n\nWishing you a wonderful day,\n${client.sign_off_name}`;
  }
  return `Hi ${name},\n\nJust a quick note in case my last email got buried. I'd love to hear more about your plans${where}.\n\n${next}\n\nBest wishes,\n${client.sign_off_name}`;
}

// ---------------------------------------------------------------------------
// Extracting a couple's details from a forwarded email
// ---------------------------------------------------------------------------
export const ExtractedEnquiry = z.object({
  is_enquiry: z.boolean(),
  couple_name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  wedding_date: z.string().nullable(),
  venue: z.string().nullable(),
  guest_count: z.number().int().nullable(),
  budget: z.string().nullable(),
  message: z.string().nullable(),
  source_platform: z.string().nullable(),
});
export type ExtractedEnquiry = z.infer<typeof ExtractedEnquiry>;

export async function extractEnquiry(emailText: string): Promise<ExtractedEnquiry> {
  if (env.aiMock) return mockExtract(emailText);
  const res = await anthropic().messages.parse({
    model: env.aiModel,
    max_tokens: 4000,
    system: EXTRACT_SYSTEM,
    output_config: { format: zodOutputFormat(ExtractedEnquiry), effort: "low" },
    messages: [{ role: "user", content: `<forwarded_email>\n${emailText.slice(0, 20000)}\n</forwarded_email>` }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) {
    throw new Error("The AI could not read this email.");
  }
  return res.parsed_output;
}

/** Very rough extraction for AI_MOCK mode: finds an email address and a date. */
function mockExtract(text: string): ExtractedEnquiry {
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g)?.find((e) => !/nettrack|resend/i.test(e)) ?? null;
  const date = text.match(/\b(20\d\d-\d\d-\d\d)\b/)?.[1] ?? null;
  const name = text.match(/(?:Name|From):\s*([^\n<]+)/i)?.[1]?.trim() ?? null;
  return {
    is_enquiry: true, couple_name: name, email, phone: null, wedding_date: date, venue: null,
    guest_count: null, budget: null, message: text.slice(0, 2000), source_platform: null,
  };
}
