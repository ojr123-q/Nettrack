/**
 * TEST DATA: 2 fake suppliers (a DJ and a photographer) and 10 realistic enquiries.
 * Dave's Discos is on the Pro plan (Phase 4), with texts and a missed call to show.
 *
 *   npm run seed
 *
 * Safe to run again: it deletes and recreates only these two demo suppliers.
 * Nothing is emailed. The supplier logins use "plus" versions of your
 * ADMIN_EMAIL (e.g. you+dave@gmail.com), which arrive in your own inbox,
 * so you can log in as each supplier to test what they see.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const admin = (process.env.ADMIN_EMAIL ?? "").toLowerCase();
if (!url || !key || !admin) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or ADMIN_EMAIL in .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const plus = (tag: string) => admin.replace("@", `+${tag}@`);

const days = (n: number) => new Date(Date.now() + n * 86400000);
const iso = (d: Date) => d.toISOString();
const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

const dave = {
  slug: "demo-daves-discos",
  business_name: "Dave's Discos",
  business_type: "dj",
  area_covered: "Birmingham and the West Midlands, up to 60 miles",
  website: "https://example.com/daves-discos",
  instagram: "@davesdiscos",
  packages: [
    { name: "Evening Party", price_from: 595, includes: "5 hours from 7pm, lighting, your must-play list" },
    { name: "Full Day", price_from: 895, includes: "ceremony, drinks reception and evening, wireless mics, uplighting" },
    { name: "Ultimate", price_from: 1195, includes: "Full Day plus LED dance floor and MC services" },
  ],
  share_prices: true,
  deposit_info: "£150 deposit secures the date; balance due 4 weeks before",
  booking_process: "Quick 15-minute call, then an online contract and deposit",
  tone_examples: [
    "Hi Sophie and Tom! Congratulations on the engagement. Hampton Manor is a gorgeous venue, I've played there loads. I'd love to chat about the music you're after. Have you got 15 minutes this week for a quick call? Cheers, Dave",
    "Hiya both, thanks so much for getting in touch! August weddings are the best. Our Full Day package covers the ceremony right through to the last dance. Shall we grab a quick call so I can hear what you've got in mind? Dave",
    "Hi Priya, lovely to hear from you! A 150-guest party is going to be brilliant. I'll double-check the diary for you and come straight back. In the meantime, what sort of music gets you both on the dance floor? Dave",
  ],
  faqs: [
    { q: "Do you take requests?", a: "Yes, I send a planning form for must-plays and do-not-plays, and take requests on the night." },
    { q: "Are you insured?", a: "Yes, £10m public liability insurance and PAT-tested equipment." },
  ],
  availability_mode: "check_with_me",
  booking_link: "https://example.com/book-a-call",
  sign_off_name: "Dave",
  phone: "07700 900123",
  contact_email: plus("dave"),
  login_email: plus("dave"),
  reply_mode: "approve",
  google_review_link: "https://example.com/review-dave",
  baseline_reply_hours: 19,
  // Phase 4: Pro plan with texts switched on (a made-up number; Twilio isn't needed to try it)
  plan: "pro",
  sms_enabled: true,
  twilio_number: "+447700900999",
};

const lens = {
  slug: "demo-lens-and-lace",
  business_name: "Lens & Lace Photography",
  business_type: "photographer",
  area_covered: "Worcestershire, Warwickshire and the Cotswolds",
  website: "https://example.com/lens-and-lace",
  instagram: "@lensandlace",
  packages: [
    { name: "Intimate", price_from: 1100, includes: "4 hours, online gallery, 300+ edited images" },
    { name: "Classic", price_from: 1650, includes: "8 hours, online gallery, engagement shoot" },
    { name: "Signature", price_from: 2250, includes: "full day, second shooter, fine-art album" },
  ],
  share_prices: false,
  deposit_info: "25% booking fee secures the date",
  booking_process: "Video call or coffee, then contract and booking fee",
  tone_examples: [
    "Hello Emma and James, thank you so much for your lovely message. A spring wedding at Pauntley Court sounds dreamy. I'd love to hear more about your plans. Would you like to arrange a video call? Warmly, Priya",
    "Hello both, congratulations! I'm so glad you found my work. Let me check my diary for your date and I'll come back to you personally. Warm wishes, Priya",
    "Hello Hannah, thank you for thinking of me for your day. Relaxed, natural photos are exactly what I love to create. Shall we have a chat over coffee or a quick video call? Warmly, Priya",
  ],
  faqs: [
    { q: "How long until we get our photos?", a: "Your full gallery arrives within 6 weeks, with a sneak peek within 48 hours." },
    { q: "Do you travel?", a: "Yes, across the UK. Travel within 40 miles of Worcester is included." },
  ],
  availability_mode: "calendar_link",
  calendar_link: "https://example.com/lens-calendar",
  booking_link: "https://example.com/lens-call",
  sign_off_name: "Priya",
  phone: "07700 900456",
  contact_email: plus("priya"),
  login_email: plus("priya"),
  reply_mode: "auto",
  google_review_link: "https://example.com/review-lens",
  baseline_reply_hours: 30,
};

type E = {
  couple_name: string; email: string; wedding: number; venue: string; guests: number; budget: string | null;
  message: string; status: string; received: number; replyMins: number | null; value: number | null; source: string;
  /** Phase 2: a past customer (wedding already happened), and what's happened with their review request. */
  past?: "due" | "clicked";
  /** Phase 4: their mobile (Dave's couples get texts too). */
  phone?: string;
};
const daveEnquiries: E[] = [
  { couple_name: "Sophie & Tom", email: "sophie.tom@example.com", wedding: 240, venue: "Hampton Manor", guests: 120, budget: "£800–£1,000", message: "Hi Dave! We're getting married next August and want a packed dance floor, lots of 90s and Motown. Are you free?", status: "new", received: -0.01, replyMins: null, value: null, source: "form", phone: "07700 900301" },
  { couple_name: "Priya & Sam", email: "priya.sam@example.com", wedding: 300, venue: "Coombe Abbey", guests: 150, budget: null, message: "Hiya, we saw you on Hitched. Could you send prices for the full day including the ceremony?", status: "replied", received: -2, replyMins: 2, value: 89500, source: "email", phone: "07700 900302" },
  { couple_name: "Laura & Mike", email: "laura.mike@example.com", wedding: 190, venue: "The Belfry", guests: 90, budget: "£700", message: "Do you do an evening-only package? We already have a band for the afternoon.", status: "follow_up", received: -6, replyMins: 1, value: 59500, source: "form" },
  { couple_name: "Aisha & Daniel", email: "aisha.daniel@example.com", wedding: 120, venue: "Birmingham Botanical Gardens", guests: 110, budget: null, message: "We'd love a mix of Bollywood and pop. Is that something you can do?", status: "call_booked", received: -9, replyMins: 3, value: 119500, source: "email" },
  { couple_name: "Chloe & Ryan", email: "chloe.ryan@example.com", wedding: 60, venue: "Hogarths Hotel", guests: 80, budget: "£900", message: "Hi! Our DJ cancelled, can you help? Wedding is in two months.", status: "booked", received: -20, replyMins: 2, value: 89500, source: "form" },
  { couple_name: "Gemma & Lee", email: "gemma.lee@example.com", wedding: 400, venue: "Warwick Castle", guests: 160, budget: null, message: "Just looking at options for 2028. What does your Ultimate package include?", status: "lost", received: -30, replyMins: 4, value: null, source: "manual" },
  // Past customers (Phase 2): their weddings have happened, so they're asked for a review.
  { couple_name: "Megan & Josh", email: "megan.josh@example.com", wedding: -9, venue: "Hampton Manor", guests: 130, budget: null, message: "Booked at a wedding fair.", status: "booked", received: -200, replyMins: 5, value: 89500, source: "manual", past: "due" },
  { couple_name: "Rachel & Owen", email: "rachel.owen@example.com", wedding: -24, venue: "Coombe Abbey", guests: 100, budget: null, message: "Booked after a phone call.", status: "booked", received: -250, replyMins: 3, value: 99500, source: "manual", past: "clicked" },
];
const lensEnquiries: E[] = [
  { couple_name: "Emma & James", email: "emma.james@example.com", wedding: 210, venue: "Pauntley Court", guests: 70, budget: "£1,500–£2,000", message: "We love your natural style! Are you available for our spring wedding? We'd like coverage from prep to first dance.", status: "new", received: -0.02, replyMins: null, value: null, source: "form" },
  { couple_name: "Hannah & Chris", email: "hannah.chris@example.com", wedding: 260, venue: "Elmore Court", guests: 100, budget: null, message: "Hello! Do you offer engagement shoots? We'd love one in the Cotswolds.", status: "replied", received: -1, replyMins: 1, value: 165000, source: "email" },
  { couple_name: "Olivia & Ben", email: "olivia.ben@example.com", wedding: 330, venue: "Stanway House", guests: 140, budget: "£2,500", message: "We'd like a second shooter and an album. Could you send your brochure?", status: "booked", received: -14, replyMins: 2, value: 225000, source: "form" },
  { couple_name: "Zara & Kai", email: "zara.kai@example.com", wedding: 150, venue: "Kin House", guests: 50, budget: "£1,200", message: "Small wedding, about 4 hours of coverage. What would you recommend?", status: "follow_up", received: -4, replyMins: 2, value: 110000, source: "form" },
  { couple_name: "Ella & Sam", email: "ella.sam@example.com", wedding: -12, venue: "Elmore Court", guests: 90, budget: null, message: "Booked through Instagram.", status: "booked", received: -300, replyMins: 4, value: 185000, source: "manual", past: "due" },
];

async function insertClient(c: Record<string, unknown>, enquiries: E[], extra?: (clientId: string) => Promise<void>) {
  await db.from("clients").delete().eq("slug", c.slug as string);
  const { data: client, error } = await db.from("clients").insert(c).select("id").single();
  if (error || !client) throw new Error(`Could not create ${c.business_name}: ${error?.message}`);

  for (const e of enquiries) {
    const received = days(e.received);
    const firstReply = e.replyMins != null ? new Date(received.getTime() + e.replyMins * 60000) : null;
    const { data: enq, error: eErr } = await db.from("enquiries").insert({
      client_id: client.id, source: e.source, couple_name: e.couple_name, email: e.email,
      wedding_date: dateOnly(days(e.wedding)), venue: e.venue, guest_count: e.guests, budget: e.budget,
      message: e.message, status: e.status, value_pence: e.value, received_at: iso(received), phone: e.phone ?? null,
      first_reply_at: firstReply ? iso(firstReply) : null,
      sequence_active: !["call_booked", "booked", "lost"].includes(e.status),
      // When it moved to Call booked / Booked / Lost (used by the monthly report)
      status_changed_at: ["call_booked", "booked", "lost"].includes(e.status) ? iso(days(e.received + 3)) : null,
    }).select("id").single();
    if (eErr || !enq) throw new Error(eErr?.message);

    // A review request that was sent and clicked (the "due" ones get created by the scheduler).
    if (e.past === "clicked") {
      const sent = days(e.wedding + 7);
      await db.from("review_requests").insert({
        client_id: client.id, enquiry_id: enq.id, to_email: e.email, status: "clicked", next_action_at: null,
        sent_at: iso(sent), clicked_at: iso(new Date(sent.getTime() + 3 * 3600 * 1000)), click_count: 1,
      });
    }

    const first = e.couple_name.split(" ")[0];
    // Phase 4: the short text that goes with the first reply email
    if (firstReply && e.phone && c.sms_enabled) {
      await db.from("texts").insert({
        client_id: client.id, enquiry_id: enq.id, direction: "outbound", kind: "reply", status: "sent",
        to_phone: "+44" + e.phone.replace(/\s/g, "").slice(1), from_phone: c.twilio_number, sent_at: iso(firstReply),
        body: `Hi ${first}, it's ${c.sign_off_name} from ${c.business_name}. Thanks for your wedding enquiry! I've just emailed you all the details (worth checking your spam folder). Any questions, just reply to this text.`,
        provider_id: `seed_text_${enq.id}`,
      });
    }
    if (firstReply) {
      await db.from("messages").insert({
        client_id: client.id, enquiry_id: enq.id, direction: "outbound", kind: "initial_reply", step: 0,
        status: "sent", to_email: e.email, sent_at: iso(firstReply), subject: `Your wedding enquiry with ${c.business_name}`,
        body: `Hi ${first},\n\nThank you so much for getting in touch, and congratulations! ${e.venue} is a beautiful choice.\n\nI'll check the diary and confirm personally. Would you like a quick call this week?\n\nBest wishes,\n${c.sign_off_name}`,
        provider_id: `seed_${enq.id}_0`,
      });
    } else {
      // A brand-new enquiry with a reply waiting for approval, so you can try the buttons.
      await db.from("messages").insert({
        client_id: client.id, enquiry_id: enq.id, direction: "outbound", kind: "initial_reply", step: 0,
        status: "pending_approval", to_email: e.email, subject: `Your wedding enquiry with ${c.business_name}`,
        body: `Hi ${first},\n\nThank you so much for your lovely message, and congratulations! A wedding at ${e.venue} sounds wonderful.\n\nI'll check my diary for your date and come back to you personally. Would you like to book a quick call?\n\nBest wishes,\n${c.sign_off_name}`,
      });
    }
    if (e.status === "follow_up" && firstReply) {
      await db.from("messages").insert({
        client_id: client.id, enquiry_id: enq.id, direction: "outbound", kind: "follow_up", step: 1,
        status: "sent", to_email: e.email, sent_at: iso(new Date(firstReply.getTime() + 2 * 86400000)),
        subject: `Re: Your wedding enquiry with ${c.business_name}`,
        body: `Hi ${first},\n\nJust a quick note in case my last email got buried. I'd love to hear more about your plans.\n\nBest wishes,\n${c.sign_off_name}`,
        provider_id: `seed_${enq.id}_1`,
      });
      await db.from("messages").insert({
        client_id: client.id, enquiry_id: enq.id, direction: "outbound", kind: "follow_up", step: 2,
        status: "scheduled", to_email: e.email, scheduled_for: iso(days(1)),
      });
    }
  }
  if (extra) await extra(client.id);
  const past = enquiries.filter((e) => e.past).length;
  console.log(`✓ ${c.business_name}: ${enquiries.length - past} enquiries + ${past} past customer${past === 1 ? "" : "s"} (login: ${c.login_email})`);
}

/** Phase 4: a missed call yesterday, texted back, and the caller's reply. */
async function daveMissedCall(clientId: string) {
  const called = days(-1);
  const texted = new Date(called.getTime() + 40_000);
  const { data: enq, error } = await db.from("enquiries").insert({
    client_id: clientId, source: "phone", phone: "+447700900303", couple_name: null,
    message: "(Missed phone call)", status: "replied", received_at: iso(called), first_reply_at: iso(texted),
    sequence_active: false, couple_replied_at: iso(new Date(called.getTime() + 600_000)),
    needs_attention: "Missed call: we texted them back. Give them a ring too.",
  }).select("id").single();
  if (error || !enq) throw new Error(error?.message);
  await db.from("missed_calls").insert({ call_sid: `seed_call_${enq.id}`, client_id: clientId, enquiry_id: enq.id, from_phone: "+447700900303", texted_back: true, created_at: iso(called) });
  await db.from("texts").insert([
    { client_id: clientId, enquiry_id: enq.id, direction: "outbound", kind: "missed_call", status: "sent", to_phone: "+447700900303",
      from_phone: dave.twilio_number, sent_at: iso(texted), provider_id: `seed_mc_${enq.id}`,
      body: "Hi, it's Dave from Dave's Discos. Sorry I missed your call! Are you enquiring about a wedding? Reply with your date and venue and I'll get straight back to you." },
    { client_id: clientId, enquiry_id: enq.id, direction: "inbound", kind: "couple_text", status: "received", from_phone: "+447700900303",
      to_phone: dave.twilio_number, sent_at: iso(new Date(called.getTime() + 600_000)), provider_id: `seed_in_${enq.id}`,
      body: "Hi Dave, yes! Saturday 14 August 2027 at Hogarths. Are you free? Jade" },
  ]);
}

async function main() {
  await insertClient(dave, daveEnquiries, daveMissedCall);
  await insertClient(lens, lensEnquiries);
  console.log("\nDone. Log in at /login with your ADMIN_EMAIL to see everything.");
  console.log("With `npm run worker` running, the past customers' review requests go out (to TEST_EMAIL) between 8am and 8pm,");
  console.log("and Dave's Discos (Pro) gets this month's social content ideas.");
}
main().catch((e) => {
  console.error("Seeding failed:", e.message);
  process.exit(1);
});
