/**
 * AI social content ideas (Phase 4, Pro plan): each month, a handful of
 * short-video and post ideas with captions, written in the supplier's voice.
 *
 * Privacy: only the BUSINESS's own details are sent to the AI (packages,
 * area, past replies for tone). No couple's name or details ever go in.
 */
import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { env } from "../env";
import { monthName, type Month } from "../schedule";
import { BUSINESS_TYPES, type Client, type ContentPlan } from "../types";

export const IDEAS_PER_MONTH = 5;

const Idea = z.object({
  title: z.string(),
  format: z.enum(["Reel / TikTok", "Carousel", "Story", "Photo post"]),
  hook: z.string(),
  shots: z.array(z.string()),
  caption: z.string(),
  hashtags: z.array(z.string()),
  best_day: z.string(),
});
const Plan = z.object({ theme: z.string(), ideas: z.array(Idea) });

/** What's going on in the UK wedding world this month (helps the AI be timely). */
export function seasonNote(month: number): string {
  const notes: Record<number, string> = {
    1: "Peak engagement season just after Christmas and New Year; couples are starting to book suppliers. Wedding fairs.",
    2: "Valentine's Day; lots of newly engaged couples researching. Wedding fairs.",
    3: "Spring; booking season in full swing for next year. Mother's Day.",
    4: "Wedding season starting; Easter weddings.",
    5: "Wedding season; bank holiday weekends.",
    6: "Peak wedding season.",
    7: "Peak wedding season; summer heat and outdoor weddings.",
    8: "Peak wedding season; late-summer weddings and bank holiday.",
    9: "Busy wedding month; golden-hour photos; next year's couples booking.",
    10: "Autumn weddings; cosy colours; Halloween.",
    11: "Winter weddings; planning for next year; Black Friday offers.",
    12: "Christmas and festive weddings; proposal season starts (lots of new engagements).",
  };
  return notes[month] ?? "";
}

function systemPrompt(): string {
  return `You plan social media content for a UK wedding supplier. You write ${IDEAS_PER_MONTH} practical ideas for the month: mostly short vertical videos (Reels/TikTok), plus the odd carousel or story.

Rules:
- Every idea must be easy for one busy person to film on a phone in under 15 minutes.
- Write the captions in the supplier's own voice (see <their_writing>), in British English, warm and natural, 40–120 words, ending with a soft call to action (e.g. "drop us a message to check your date").
- Use only facts given in <business>. Never invent reviews, testimonials, awards, couples' names, venues they've worked at, or prices that aren't listed.
- No real couple's personal details: suggest showing hands, details, set-up and behind-the-scenes, or getting the couple's permission first.
- Hashtags: 5–10, mixing wedding, trade and local ones for their area.
- best_day: a day of the week and rough time (e.g. "Sunday evening").
- The theme is one short sentence tying the month together.
Write exactly ${IDEAS_PER_MONTH} ideas.`;
}

function businessBlock(client: Client, month: Month): string {
  const packages = client.packages.map((p) => `- ${p.name}${client.share_prices && p.price_from ? ` (from £${p.price_from})` : ""}: ${p.includes}`).join("\n");
  const faqs = client.faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n");
  return `<business>
Name: ${client.business_name}
Type: ${BUSINESS_TYPES[client.business_type]}
Area: ${client.area_covered ?? "not given"}
Instagram: ${client.instagram ?? "not given"}
Packages:
${packages || "(none listed)"}
FAQs:
${faqs || "(none)"}
</business>

<their_writing>
${client.tone_examples.slice(0, 4).join("\n---\n")}
</their_writing>

<month>${monthName(month)}. ${seasonNote(month.month)}</month>

Write the plan now.`;
}

/** Make sure the plan is usable whatever comes back (trim, cap, drop empties). */
export function tidyPlan(raw: z.infer<typeof Plan>): ContentPlan {
  const ideas = raw.ideas
    .filter((i) => i.title.trim() && i.caption.trim())
    .slice(0, IDEAS_PER_MONTH + 1)
    .map((i) => ({
      ...i,
      shots: i.shots.map((s) => s.trim()).filter(Boolean).slice(0, 8),
      hashtags: i.hashtags.map((h) => (h.trim().startsWith("#") ? h.trim() : `#${h.trim()}`).replace(/\s+/g, "")).filter((h) => h.length > 1).slice(0, 12),
    }));
  if (ideas.length === 0) throw new Error("The AI didn't return any usable ideas.");
  return { theme: raw.theme.trim() || "Ideas for the month", ideas };
}

/**
 * The request for one month's plan. It's sent through Anthropic's Message
 * Batches service (half price, no rush): writing 5 ideas takes longer than
 * the every-minute scheduler is allowed to run, so we hand the job over and
 * collect the answer on a later run (usually within a few minutes).
 */
export function contentPlanRequest(client: Client, month: Month) {
  return {
    model: env.aiModel,
    max_tokens: 16000,
    system: systemPrompt(),
    output_config: { format: zodOutputFormat(Plan), effort: "medium" as const },
    messages: [{ role: "user" as const, content: businessBlock(client, month) }],
  };
}

/** Turn the AI's JSON answer into a checked, tidy plan (throws if it's unusable). */
export function parsePlanText(text: string): ContentPlan {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("The AI's answer wasn't valid JSON.");
  }
  const parsed = Plan.safeParse(json);
  if (!parsed.success) throw new Error("The AI's answer wasn't in the expected shape.");
  return tidyPlan(parsed.data);
}

/** Simple, safe ideas used when AI_MOCK=true. */
export function mockPlan(client: Client, month: Month): ContentPlan {
  const label = BUSINESS_TYPES[client.business_type];
  // "Photographer" -> "photographer", but keep "DJ" in capitals.
  const type = label === label.toUpperCase() ? label : label.toLowerCase();
  const area = client.area_covered ?? "the UK";
  const tag = `#${(client.area_covered ?? "UK").split(/[ ,]/)[0]}Weddings`;
  const sign = client.sign_off_name;
  const base = ["#WeddingSupplier", "#UKWedding", "#WeddingInspo", tag, `#Wedding${BUSINESS_TYPES[client.business_type].replace(/\s/g, "")}`];
  const idea = (title: string, format: string, hook: string, shots: string[], caption: string, best_day: string) =>
    ({ title, format, hook, shots, caption, hashtags: base, best_day });
  return {
    theme: `${monthName(month)}: show couples what it's really like to work with ${client.business_name}.`,
    ideas: [
      idea("A day in the life", "Reel / TikTok", `POV: you booked a ${type} for your wedding…`, ["Packing the kit", "Arriving at the venue", "One quick shot of the finished set-up"], `Ever wondered what goes on before your big day starts? Here's a peek behind the scenes. Every wedding gets the same care. Message us to check your date in ${area}! – ${sign}`, "Sunday evening"),
      idea("Answer a question couples ask", "Reel / TikTok", "The question I get asked most…", ["Talk to camera for 20 seconds", "Show the thing you're talking about"], `One of the questions we hear most, answered. Got another? Pop it in the comments or drop us a message. – ${sign}`, "Wednesday lunchtime"),
      idea("Before and after", "Reel / TikTok", "Wait for it…", ["Empty room or blank set-up", "The finished result"], `From empty room to party ready. This is our favourite part. Planning a ${monthName(month).split(" ")[0]} wedding? Let's chat. – ${sign}`, "Friday evening"),
      idea("Meet the team", "Carousel", `Hi, I'm ${sign}!`, ["A photo of you", "Your kit or workspace", "A fun fact slide"], `Hi, I'm ${sign} from ${client.business_name}! A little about me and why I love weddings. Say hello in the comments. – ${sign}`, "Monday morning"),
      idea("Packages explained", "Story", "Not sure what you need? 30-second guide", ["One slide per package", "A final 'message me' slide"], `Quick guide to what's included in each package. Any questions, just reply to this story! – ${sign}`, "Tuesday evening"),
    ],
  };
}
