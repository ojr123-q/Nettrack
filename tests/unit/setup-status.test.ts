/** The /setup checklist: ticks the right things and never needs values shown. */
import { describe, expect, it } from "vitest";
import { coreReady, setupChecklist } from "@/lib/setup-status";

const core = {
  NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  ADMIN_EMAIL: "me@example.com",
  APP_SECRET: "a".repeat(64),
  CRON_SECRET: "c".repeat(64),
  APP_URL: "https://nettrack-jchv.netlify.app",
};

describe("setup checklist", () => {
  it("isn't ready with nothing filled in", () => {
    expect(coreReady(setupChecklist({}))).toBe(false);
  });
  it("is ready once the 7 essential settings are in", () => {
    expect(coreReady(setupChecklist(core))).toBe(true);
  });
  it("rejects a too-short APP_SECRET", () => {
    expect(coreReady(setupChecklist({ ...core, APP_SECRET: "short" }))).toBe(false);
  });
  it("counts AI_MOCK=true as fine for the Claude key, and ADMIN_EMAIL for TEST_EMAIL", () => {
    const g = setupChecklist({ ...core, AI_MOCK: "true" })[1].items;
    expect(g.find((i) => i.name === "ANTHROPIC_API_KEY")!.ok).toBe(true);
    expect(g.find((i) => i.name === "TEST_EMAIL")!.ok).toBe(true);
  });
  it("treats blank settings as missing", () => {
    expect(setupChecklist({ ADMIN_EMAIL: "  " })[0].items.find((i) => i.name === "ADMIN_EMAIL")!.ok).toBe(false);
  });
});
