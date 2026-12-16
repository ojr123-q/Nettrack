/**
 * Health check: a list of "is everything working?" checks, shown on the Logs
 * page and (if anything is wrong) as a red box on your dashboard.
 *
 * healthChecks() is a plain calculation (easy to test). loadHealth() fetches
 * the facts it needs from the database.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

/** ok = fine, warning = worth knowing, problem = something isn't working. */
export type HealthLevel = "ok" | "warning" | "problem";
export type HealthCheck = { name: string; level: HealthLevel; message: string };

export type HealthFacts = {
  now: Date;
  /** When the background job last ran, and whether that run had errors. */
  scheduler: { ranAt: string; ok: boolean; detail: string | null } | null;
  /** Messages that should have gone out more than 30 minutes ago but haven't. */
  overdueCount: number;
  /** Sends that failed for good in the last 24 hours. */
  failedLastDay: number;
  settings: {
    testMode: boolean;
    aiMock: boolean;
    hasAnthropicKey: boolean;
    hasResendKey: boolean;
    hasSendDomain: boolean;
    hasInboundDomain: boolean;
    stripeConfigured: boolean;
    appUrl: string;
    hasTwilio: boolean;
    hasTestPhone: boolean;
  };
  /** How many businesses have texts switched on (Phase 4). */
  smsClients: number;
};

/** The background job runs every minute; after this long with no run, something's wrong. */
export const SCHEDULER_STALE_MINUTES = 15;

function minutesAgo(now: Date, ts: string) {
  return Math.round((now.getTime() - new Date(ts).getTime()) / 60_000);
}

export function healthChecks(f: HealthFacts): HealthCheck[] {
  const s = f.settings;
  const out: HealthCheck[] = [];

  // 1. Is the background job running? (It sends every reply, follow-up and review request.)
  if (!f.scheduler) {
    out.push({ name: "Background job", level: "problem", message: "Has never run. Nothing will be sent until it does. Check the Netlify scheduled function (README → Netlify) or run `npm run worker` locally." });
  } else {
    const mins = minutesAgo(f.now, f.scheduler.ranAt);
    if (mins > SCHEDULER_STALE_MINUTES) {
      out.push({ name: "Background job", level: "problem", message: `Last ran ${mins} minutes ago (it should run every minute). Nothing is being sent. Check Netlify → Logs → Functions → tick, and that CRON_SECRET matches.` });
    } else if (!f.scheduler.ok) {
      out.push({ name: "Background job", level: "problem", message: `Running, but the last run hit an error: ${f.scheduler.detail ?? "see Recent events below"}.` });
    } else {
      out.push({ name: "Background job", level: "ok", message: `Ran ${mins <= 0 ? "just now" : `${mins} min ago`}.` });
    }
  }

  // 2. Anything stuck?
  if (f.overdueCount > 0) {
    out.push({ name: "Overdue messages", level: "problem", message: `${f.overdueCount} message${f.overdueCount === 1 ? " is" : "s are"} more than 30 minutes late. Press “Run due work now” above; if they stay stuck, look at Recent events.` });
  } else {
    out.push({ name: "Overdue messages", level: "ok", message: "Nothing is late." });
  }
  if (f.failedLastDay > 0) {
    out.push({ name: "Failed sends", level: "warning", message: `${f.failedLastDay} send${f.failedLastDay === 1 ? "" : "s"} failed in the last 24 hours. See “Failed sends” below to retry.` });
  }

  // 3. Settings.
  if (s.aiMock) {
    out.push({ name: "AI", level: s.testMode ? "warning" : "problem", message: "AI_MOCK is on, so replies are basic templates, not written by Claude. Turn it off before going live." });
  } else if (!s.hasAnthropicKey) {
    out.push({ name: "AI", level: "problem", message: "ANTHROPIC_API_KEY is missing, so no replies can be written." });
  } else {
    out.push({ name: "AI", level: "ok", message: "Claude is connected." });
  }

  if (!s.hasResendKey) {
    out.push({ name: "Email sending", level: s.testMode ? "warning" : "problem", message: "RESEND_API_KEY is missing, so emails are only printed to the log, not sent." });
  } else if (!s.hasSendDomain) {
    out.push({ name: "Email sending", level: "warning", message: "EMAIL_SEND_DOMAIN isn't set, so emails come from Resend's test address and can only reach your own inbox. Add your domain in Resend (README → Resend)." });
  } else {
    out.push({ name: "Email sending", level: "ok", message: "Resend is connected." });
  }

  if (!s.hasInboundDomain) {
    out.push({ name: "Couple replies", level: "warning", message: "EMAIL_INBOUND_DOMAIN isn't set, so when a couple replies it goes straight to the supplier and Nettrack can't see it. Follow-ups then only stop when the supplier marks the enquiry (or the couple unsubscribes)." });
  } else {
    out.push({ name: "Couple replies", level: "ok", message: "Replies come through Nettrack, so follow-ups stop automatically." });
  }

  if (s.testMode) {
    out.push({ name: "Test mode", level: "warning", message: "TEST_MODE is on: every email goes to your test address, never to real couples or suppliers. Turn it off (TEST_MODE=false) when you go live." });
  }

  if (!s.appUrl.startsWith("https://") && !s.appUrl.startsWith("http://localhost")) {
    out.push({ name: "Website address", level: "problem", message: `APP_URL is “${s.appUrl}”. It must be the full https:// address of the live site, or every link in emails will be broken.` });
  }

  if (f.smsClients > 0) {
    if (!s.hasTwilio) {
      out.push({ name: "Texts", level: s.testMode ? "warning" : "problem", message: `${f.smsClients} business${f.smsClients === 1 ? " has" : "es have"} texts switched on, but TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN are missing, so texts are only printed to the log and missed calls aren't caught.` });
    } else if (s.testMode && !s.hasTestPhone) {
      out.push({ name: "Texts", level: "warning", message: "Test mode is on and TEST_PHONE is empty, so texts are only printed to the log. Add your own mobile as TEST_PHONE to receive them." });
    } else {
      out.push({ name: "Texts", level: "ok", message: "Twilio is connected." });
    }
  }

  if (!s.stripeConfigured) {
    out.push({ name: "Billing", level: "warning", message: "Stripe isn't set up yet, so clients can't pay online." });
  }

  return out;
}

/** Fetch the facts and run the checks. Pass a database client the admin can read with. */
export async function loadHealth(db: SupabaseClient, now = new Date()): Promise<HealthCheck[]> {
  const overdueBefore = new Date(now.getTime() - 30 * 60_000).toISOString();
  const dayAgo = new Date(now.getTime() - 24 * 3600_000).toISOString();
  const [beat, overdue, overdueReviews, failed, overdueTexts, failedTexts, smsClients] = await Promise.all([
    db.from("heartbeats").select("ran_at, ok, detail").eq("name", "scheduler").maybeSingle(),
    db.from("messages").select("id", { count: "exact", head: true })
      .in("status", ["scheduled", "approved"]).lte("scheduled_for", overdueBefore),
    db.from("review_requests").select("id", { count: "exact", head: true })
      .in("status", ["scheduled", "sent"]).lte("next_action_at", overdueBefore),
    db.from("messages").select("id", { count: "exact", head: true })
      .eq("status", "failed").gte("updated_at", dayAgo),
    db.from("texts").select("id", { count: "exact", head: true })
      .eq("status", "scheduled").lte("scheduled_for", overdueBefore),
    db.from("texts").select("id", { count: "exact", head: true })
      .eq("status", "failed").gte("updated_at", dayAgo),
    db.from("clients").select("id", { count: "exact", head: true }).eq("sms_enabled", true).eq("plan", "pro"),
  ]);
  return healthChecks({
    now,
    scheduler: beat.data ? { ranAt: beat.data.ran_at, ok: beat.data.ok, detail: beat.data.detail } : null,
    overdueCount: (overdue.count ?? 0) + (overdueReviews.count ?? 0) + (overdueTexts.count ?? 0),
    failedLastDay: (failed.count ?? 0) + (failedTexts.count ?? 0),
    smsClients: smsClients.count ?? 0,
    settings: {
      testMode: env.testMode,
      aiMock: env.aiMock,
      hasAnthropicKey: !!env.anthropicKey,
      hasResendKey: !!env.resendKey,
      hasSendDomain: !!env.sendDomain,
      hasInboundDomain: !!env.inboundDomain,
      stripeConfigured: env.stripeConfigured,
      appUrl: env.appUrl,
      hasTwilio: env.twilioConfigured,
      hasTestPhone: !!env.testPhone,
    },
  });
}
