/**
 * The /setup page's checklist: which settings are filled in on Netlify.
 * Only setting NAMES are ever shown, never their values.
 * Pure function (takes the settings as a plain object) so it's easy to test.
 */

export type SetupItem = {
  name: string;         // the setting's name, e.g. ADMIN_EMAIL
  ok: boolean;
  help: string;         // where to get it, in plain English
};
export type SetupGroup = { title: string; note: string; items: SetupItem[] };

type Settings = Record<string, string | undefined>;
const has = (s: Settings, k: string) => !!s[k]?.trim();

export function setupChecklist(s: Settings): SetupGroup[] {
  const item = (name: string, help: string, ok = has(s, name)): SetupItem => ({ name, ok, help });
  return [
    {
      title: "1. Needed for the site to work",
      note: "Without these you can't log in and the forms don't work.",
      items: [
        item("NEXT_PUBLIC_SUPABASE_URL", "Supabase → Project Settings → API → Project URL"),
        item("NEXT_PUBLIC_SUPABASE_ANON_KEY", "Supabase → Project Settings → API → anon / publishable key"),
        item("SUPABASE_SERVICE_ROLE_KEY", "Supabase → Project Settings → API → service_role / secret key (keep it secret)"),
        item("ADMIN_EMAIL", "Your own email address: logging in with it makes you the admin"),
        item("APP_SECRET", "Already done for you", has(s, "APP_SECRET") && s.APP_SECRET!.length >= 32),
        item("CRON_SECRET", "Already done for you"),
        item("APP_URL", "Your site's address, e.g. https://nettrack-jchv.netlify.app"),
      ],
    },
    {
      title: "2. Needed to send real replies",
      note: "Until these are in, replies are simple templates and emails are only written to the log.",
      items: [
        item("ANTHROPIC_API_KEY", "console.anthropic.com → API Keys (or set AI_MOCK=true to test without it)", has(s, "ANTHROPIC_API_KEY") || /^(true|1|yes)$/.test(s.AI_MOCK ?? "")),
        item("RESEND_API_KEY", "resend.com → API Keys"),
        item("TEST_EMAIL", "Your own email: in test mode every email goes here", has(s, "TEST_EMAIL") || has(s, "ADMIN_EMAIL")),
        item("PRIVACY_CONTACT_EMAIL", "The email shown on the privacy page for data requests"),
      ],
    },
    {
      title: "3. Needed for couples' replies and forwarded enquiries",
      note: "Do these once the site is working (README section 2c).",
      items: [
        item("EMAIL_INBOUND_DOMAIN", "Resend → Receiving → your receiving address"),
        item("RESEND_WEBHOOK_SECRET", "Resend → Webhooks → your endpoint → signing secret"),
      ],
    },
    {
      title: "4. Later: payments and texts",
      note: "Only needed when you sign a paying client (Stripe) or a Pro client (Twilio).",
      items: [
        item("STRIPE_SECRET_KEY", "stripe.com → Developers → API keys"),
        item("STRIPE_WEBHOOK_SECRET", "stripe.com → Developers → Webhooks → signing secret"),
        item("TWILIO_ACCOUNT_SID", "twilio.com → Console → Account Info"),
        item("TWILIO_AUTH_TOKEN", "twilio.com → Console → Account Info"),
      ],
    },
  ];
}

/** True once everything in group 1 is filled in. */
export function coreReady(groups: SetupGroup[]): boolean {
  return groups[0].items.every((i) => i.ok);
}
