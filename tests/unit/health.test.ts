/** Health check: the warnings on the Logs page and dashboard. */
import { describe, expect, it } from "vitest";
import { healthChecks, type HealthFacts } from "@/lib/health";

const NOW = new Date("2026-12-16T15:00:00Z");
const minsAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

/** Everything set up and working, live. Each test changes one thing. */
function live(over: Partial<HealthFacts> = {}, settings: Partial<HealthFacts["settings"]> = {}): HealthFacts {
  return {
    now: NOW,
    scheduler: { ranAt: minsAgo(1), ok: true, detail: null },
    overdueCount: 0,
    failedLastDay: 0,
    settings: {
      testMode: false, aiMock: false, hasAnthropicKey: true, hasResendKey: true, hasSendDomain: true,
      hasInboundDomain: true, stripeConfigured: true, appUrl: "https://nettrack.example",
      hasTwilio: true, hasTestPhone: true, ...settings,
    },
    smsClients: 0,
    ...over,
  };
}
const level = (f: HealthFacts, name: string) => healthChecks(f).find((c) => c.name === name)?.level;
const problems = (f: HealthFacts) => healthChecks(f).filter((c) => c.level === "problem").map((c) => c.name);

describe("health check", () => {
  it("a fully set-up live system has no problems or warnings", () => {
    expect(healthChecks(live()).every((c) => c.level === "ok")).toBe(true);
  });
  it("flags a background job that has never run", () => {
    expect(level(live({ scheduler: null }), "Background job")).toBe("problem");
  });
  it("flags a background job that stopped (over 15 minutes)", () => {
    expect(level(live({ scheduler: { ranAt: minsAgo(14), ok: true, detail: null } }), "Background job")).toBe("ok");
    expect(level(live({ scheduler: { ranAt: minsAgo(16), ok: true, detail: null } }), "Background job")).toBe("problem");
  });
  it("flags a background job whose last run errored, with the error", () => {
    const c = healthChecks(live({ scheduler: { ranAt: minsAgo(1), ok: false, detail: "Supabase down" } }))[0];
    expect(c.level).toBe("problem");
    expect(c.message).toContain("Supabase down");
  });
  it("flags late emails and recent failures", () => {
    expect(level(live({ overdueCount: 3 }), "Overdue messages")).toBe("problem");
    expect(level(live({ failedLastDay: 1 }), "Failed sends")).toBe("warning");
  });
  it("missing AI or email keys are problems when live, warnings in test mode", () => {
    expect(problems(live({}, { hasAnthropicKey: false }))).toContain("AI");
    expect(problems(live({}, { aiMock: true }))).toContain("AI");
    expect(level(live({}, { aiMock: true, testMode: true }), "AI")).toBe("warning");
    expect(problems(live({}, { hasResendKey: false }))).toContain("Email sending");
    expect(level(live({}, { hasResendKey: false, testMode: true }), "Email sending")).toBe("warning");
  });
  it("warns about test mode, no inbound domain, no Stripe", () => {
    expect(level(live({}, { testMode: true }), "Test mode")).toBe("warning");
    expect(level(live({}, { hasInboundDomain: false }), "Couple replies")).toBe("warning");
    expect(level(live({}, { stripeConfigured: false }), "Billing")).toBe("warning");
  });
  it("texts: only checked when a business has them on; missing Twilio keys are a problem when live", () => {
    expect(level(live(), "Texts")).toBeUndefined();
    expect(level(live({ smsClients: 1 }), "Texts")).toBe("ok");
    expect(problems(live({ smsClients: 1 }, { hasTwilio: false }))).toContain("Texts");
    expect(level(live({ smsClients: 1 }, { hasTwilio: false, testMode: true }), "Texts")).toBe("warning");
    expect(level(live({ smsClients: 1 }, { testMode: true, hasTestPhone: false }), "Texts")).toBe("warning");
  });
  it("flags an APP_URL that isn't https (links in emails would break)", () => {
    expect(problems(live({}, { appUrl: "nettrack-jchv.netlify.app" }))).toContain("Website address");
    expect(problems(live({}, { appUrl: "http://localhost:3000" }))).not.toContain("Website address");
  });
});
