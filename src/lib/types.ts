/** Shapes of the rows in our database tables (see supabase/migrations). */

export const BUSINESS_TYPES = {
  dj: "DJ",
  photographer: "Photographer",
  videographer: "Videographer",
  florist: "Florist",
  band: "Band",
  photo_booth: "Photo booth",
  caterer: "Caterer",
  mobile_bar: "Mobile bar",
  other: "Other",
} as const;
export type BusinessType = keyof typeof BUSINESS_TYPES;

export type Package = { name: string; price_from: number | null; includes: string };
export type Faq = { q: string; a: string };

export type Client = {
  id: string;
  slug: string;
  business_name: string;
  business_type: BusinessType;
  area_covered: string | null;
  website: string | null;
  instagram: string | null;
  packages: Package[];
  share_prices: boolean;
  deposit_info: string | null;
  booking_process: string | null;
  tone_examples: string[];
  faqs: Faq[];
  availability_mode: "calendar_link" | "check_with_me";
  calendar_link: string | null;
  booking_link: string | null;
  contract_link: string | null;
  sign_off_name: string;
  phone: string | null;
  email_signature: string | null;
  contact_email: string;
  login_email: string | null;
  reply_mode: "approve" | "auto";
  followup_days: number[];
  followups_need_approval: boolean;
  google_review_link: string | null;
  review_delay_days: number;
  baseline_reply_hours: number | null;
  automations_paused: boolean;
  paused_reason: "admin" | "billing" | null;
  plan: "starter" | "pro";
  // Billing (Phase 3) – filled in from Stripe; card details are never stored here
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  billing_interval: "month" | "year" | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  // Texts and calls (Phase 4, Pro plan)
  sms_enabled: boolean;
  twilio_number: string | null;
  forward_to_phone: string | null;
  missed_call_text: string | null;
  created_at: string;
  updated_at: string;
};

export const STATUSES = {
  new: "New",
  replied: "Replied",
  follow_up: "Follow-up",
  call_booked: "Call booked",
  booked: "Booked",
  lost: "Lost",
} as const;
export type EnquiryStatus = keyof typeof STATUSES;
/** Once an enquiry reaches one of these, no more follow-ups (email or text). */
export const STOP_STATUSES: EnquiryStatus[] = ["call_booked", "booked", "lost"];

export type Enquiry = {
  id: string;
  client_id: string;
  source: "form" | "email" | "manual" | "phone" | "sms";
  source_ref: string | null;
  couple_name: string | null;
  email: string | null;
  phone: string | null;
  /** The phone tidied to +447... if it's a UK mobile (worked out by the database). */
  mobile: string | null;
  wedding_date: string | null; // YYYY-MM-DD
  venue: string | null;
  guest_count: number | null;
  budget: string | null;
  message: string | null;
  original_email: string | null;
  status: EnquiryStatus;
  value_pence: number | null;
  reply_token: string;
  sequence_active: boolean;
  consent_basis: string;
  needs_attention: string | null;
  received_at: string;
  first_reply_at: string | null;
  couple_replied_at: string | null;
  status_changed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MessageStatus =
  | "scheduled" | "pending_approval" | "approved" | "sending" | "sent"
  | "failed" | "rejected" | "cancelled" | "received";
export type MessageKind = "initial_reply" | "follow_up" | "closing" | "couple_reply" | "manual";

export type Message = {
  id: string;
  client_id: string;
  enquiry_id: string;
  direction: "outbound" | "inbound";
  kind: MessageKind;
  step: number;
  status: MessageStatus;
  scheduled_for: string | null;
  to_email: string | null;
  subject: string | null;
  body: string | null;
  ai_flags: string[];
  approved_by: string | null;
  approved_at: string | null;
  sent_at: string | null;
  provider_id: string | null;
  error: string | null;
  attempts: number;
  created_at: string;
  updated_at: string;
};

/** Format pence as "£1,250". */
export function formatPounds(pence: number | null | undefined): string {
  if (pence == null) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency", currency: "GBP", maximumFractionDigits: 0,
  }).format(pence / 100);
}

/** Format a YYYY-MM-DD date as "Sat 14 June 2027". */
export function formatWeddingDate(d: string | null | undefined): string {
  if (!d) return "date not given";
  const date = new Date(`${d}T12:00:00Z`);
  return date.toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London",
  });
}

// ----- Phase 2 -----
export type ReviewStatus = "scheduled" | "sent" | "reminded" | "clicked" | "cancelled" | "failed";
export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  scheduled: "Scheduled",
  sent: "Sent (reminder to follow if not clicked)",
  reminded: "Sent + reminder sent",
  clicked: "They clicked the review link 🎉",
  cancelled: "Cancelled",
  failed: "Failed to send",
};

export type ReviewRequest = {
  id: string;
  client_id: string;
  enquiry_id: string;
  to_email: string;
  status: ReviewStatus;
  next_action_at: string | null;
  click_token: string;
  sent_at: string | null;
  reminder_sent_at: string | null;
  clicked_at: string | null;
  click_count: number;
  attempts: number;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export type MonthlyReportRow = {
  client_id: string;
  month: string; // YYYY-MM-01
  status: "sending" | "sent" | "failed";
  stats: Record<string, unknown>;
  sent_to: string | null;
  sent_at: string | null;
  attempts: number;
  error: string | null;
  created_at: string;
  updated_at: string;
};

// ----- Phase 3 -----
export type DemoRequest = {
  id: string;
  name: string;
  business_name: string;
  business_type: string | null;
  email: string;
  phone: string | null;
  message: string | null;
  handled: boolean;
  created_at: string;
};

// ----- Phase 4 -----
export type TextKind = "reply" | "follow_up" | "missed_call" | "manual" | "couple_text";
export type TextStatus = "scheduled" | "sending" | "sent" | "failed" | "cancelled" | "received";
export type Text = {
  id: string;
  client_id: string;
  enquiry_id: string;
  direction: "outbound" | "inbound";
  kind: TextKind;
  status: TextStatus;
  scheduled_for: string | null;
  to_phone: string | null;
  from_phone: string | null;
  body: string;
  sent_at: string | null;
  provider_id: string | null;
  sent_by: string | null;
  error: string | null;
  attempts: number;
  created_at: string;
  updated_at: string;
};

export type ContentIdea = {
  title: string;
  format: string;
  hook: string;
  shots: string[];
  caption: string;
  hashtags: string[];
  best_day: string;
};
/** One month's plan: a theme for the month and a handful of ideas. */
export type ContentPlan = { theme: string; ideas: ContentIdea[] };
export type ContentIdeasRow = {
  client_id: string;
  month: string; // YYYY-MM-01
  status: "generating" | "ready" | "failed";
  ideas: ContentPlan;
  generations: number;
  batch_id: string | null;
  emailed_at: string | null;
  attempts: number;
  error: string | null;
  created_at: string;
  updated_at: string;
};
