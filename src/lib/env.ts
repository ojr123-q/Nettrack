/**
 * All settings come from environment variables (.env.local on your laptop,
 * "Environment variables" in Netlify when live). See .env.example for what
 * each one means. This file reads them in one place and gives clear errors.
 */
import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing setting ${name}. Add it to .env.local (see .env.example for an explanation).`,
    );
  }
  return value;
}

const bool = (name: string, fallback: boolean) => {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  return v === "true" || v === "1" || v === "yes";
};

export const env = {
  // Where the app lives, e.g. https://nettrack.netlify.app (no trailing slash)
  get appUrl() {
    return (process.env.APP_URL ?? process.env.URL ?? "http://localhost:3000").replace(/\/$/, "");
  },
  get supabaseUrl() { return required("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabaseAnonKey() { return required("NEXT_PUBLIC_SUPABASE_ANON_KEY"); },
  get supabaseServiceKey() { return required("SUPABASE_SERVICE_ROLE_KEY"); },

  /** Your email: this login becomes the admin. */
  get adminEmail() { return required("ADMIN_EMAIL").toLowerCase(); },

  /** Long random string used to sign approval and unsubscribe links. */
  get appSecret() {
    const s = required("APP_SECRET");
    if (s.length < 32) throw new Error("APP_SECRET must be at least 32 characters long.");
    return s;
  },
  /** Protects the "run due work" endpoint that the scheduler calls. */
  get cronSecret() { return required("CRON_SECRET"); },

  // ----- Claude -----
  get anthropicKey() { return process.env.ANTHROPIC_API_KEY ?? ""; },
  /** AI_MOCK=true writes simple template replies with no API calls (free, for testing). */
  get aiMock() { return bool("AI_MOCK", false); },
  get aiModel() { return process.env.AI_MODEL || "claude-opus-5-5"; },

  // ----- Email (Resend) -----
  get resendKey() { return process.env.RESEND_API_KEY ?? ""; },
  get resendWebhookSecret() { return process.env.RESEND_WEBHOOK_SECRET ?? ""; },
  /** Domain you send from, e.g. mail.nettrack.co.uk. Empty = Resend's test sender. */
  get sendDomain() { return process.env.EMAIL_SEND_DOMAIN ?? ""; },
  /** Domain that receives email, e.g. in.nettrack.co.uk or abcd1234.resend.app */
  get inboundDomain() { return (process.env.EMAIL_INBOUND_DOMAIN ?? "").toLowerCase(); },

  // ----- Stripe (Phase 3) -----
  /** sk_test_... while testing, sk_live_... when you take real payments. */
  get stripeKey() { return required("STRIPE_SECRET_KEY"); },
  get stripeConfigured() { return !!process.env.STRIPE_SECRET_KEY; },
  /** whsec_... from the Stripe webhook you create (see README). */
  get stripeWebhookSecret() { return required("STRIPE_WEBHOOK_SECRET"); },

  // ----- Twilio: texts and missed calls (Phase 4, optional) -----
  /** ACxxxxxxxx from the Twilio console. */
  get twilioAccountSid() { return process.env.TWILIO_ACCOUNT_SID ?? ""; },
  /** The Auth Token next to it. Also used to check that webhooks really come from Twilio. */
  get twilioAuthToken() { return process.env.TWILIO_AUTH_TOKEN ?? ""; },
  get twilioConfigured() { return !!process.env.TWILIO_ACCOUNT_SID && !!process.env.TWILIO_AUTH_TOKEN; },

  // ----- Landing page -----
  /** Optional: your Calendly (or similar) link, shown after someone asks for a demo. */
  get demoBookingUrl() { return process.env.DEMO_BOOKING_URL ?? ""; },

  // ----- Safety -----
  /** TEST MODE: every email goes to TEST_EMAIL instead of real couples/suppliers. */
  get testMode() { return bool("TEST_MODE", true); },
  get testEmail() { return process.env.TEST_EMAIL || process.env.ADMIN_EMAIL || ""; },
  get maxEmailsPerCouplePerDay() { return Number(process.env.MAX_EMAILS_PER_COUPLE_PER_DAY ?? 2); },
  /** In TEST MODE every text goes to this UK mobile. Empty = texts are only printed, never sent. */
  get testPhone() { return process.env.TEST_PHONE ?? ""; },
  /** Most automatic texts one couple can get in a day (texts you type yourself aren't limited by this). */
  get maxTextsPerCouplePerDay() { return Number(process.env.MAX_TEXTS_PER_COUPLE_PER_DAY ?? 1); },
};
