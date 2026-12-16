/**
 * Phase 3: plans and prices, what happens to a client when their
 * subscription changes, payment links, and the demo form checks.
 */
import { describe, expect, it } from "vitest";
import {
  annualPence, billingDecision, fromLookupKey, lookupKey, PLANS, pricePence, subscriptionLabel,
} from "@/lib/plans";
import { payToken, verifyToken } from "@/lib/tokens";
import { DemoInput } from "@/lib/demo-input";

const SECRET = "x".repeat(40);

describe("prices", () => {
  it("Starter is £150/month and Pro is £250/month", () => {
    expect(PLANS.starter.monthlyPence).toBe(15000);
    expect(PLANS.pro.monthlyPence).toBe(25000);
  });
  it("annual is 2 months free (10 × monthly)", () => {
    expect(annualPence("starter")).toBe(150000);
    expect(annualPence("pro")).toBe(250000);
    expect(pricePence("pro", "year")).toBe(250000);
    expect(pricePence("starter", "month")).toBe(15000);
  });
  it("turns plans into Stripe lookup keys and back", () => {
    expect(lookupKey("starter", "month")).toBe("nettrack_starter_monthly");
    expect(lookupKey("pro", "year")).toBe("nettrack_pro_annual");
    for (const plan of ["starter", "pro"] as const) {
      for (const interval of ["month", "year"] as const) {
        expect(fromLookupKey(lookupKey(plan, interval))).toEqual({ plan, interval });
      }
    }
    expect(fromLookupKey("someone_elses_price")).toBeNull();
    expect(fromLookupKey(null)).toBeNull();
  });
});

describe("when a subscription changes", () => {
  const base = { businessName: "Dave's Discos", paused: false, pausedReason: null } as const;

  it("cancelled → pause automations and tell the admin", () => {
    const d = billingDecision({ ...base, oldStatus: "active", newStatus: "canceled" });
    expect(d.pause).toBe(true);
    expect(d.resume).toBe(false);
    expect(d.warnAdmin).toContain("paused");
  });

  it("unpaid (all retries failed) → pause", () => {
    expect(billingDecision({ ...base, oldStatus: "past_due", newStatus: "unpaid" }).pause).toBe(true);
  });

  it("payment late → keep working but warn the admin once", () => {
    const d = billingDecision({ ...base, oldStatus: "active", newStatus: "past_due" });
    expect(d.pause).toBe(false);
    expect(d.warnAdmin).toContain("late");
    expect(billingDecision({ ...base, oldStatus: "past_due", newStatus: "past_due" }).warnAdmin).toBeNull();
  });

  it("paying again after a billing pause → switch back on", () => {
    const d = billingDecision({ ...base, paused: true, pausedReason: "billing", oldStatus: "canceled", newStatus: "active" });
    expect(d.resume).toBe(true);
    expect(d.warnAdmin).toContain("switched back on");
  });

  it("never undoes a pause the ADMIN made", () => {
    const d = billingDecision({ ...base, paused: true, pausedReason: "admin", oldStatus: "past_due", newStatus: "active" });
    expect(d.resume).toBe(false);
    expect(d.pause).toBe(false);
  });

  it("does nothing for a normal renewal", () => {
    expect(billingDecision({ ...base, oldStatus: "active", newStatus: "active" })).toEqual({ pause: false, resume: false, warnAdmin: null });
  });

  it("doesn't pause twice or nag twice", () => {
    const d = billingDecision({ ...base, paused: true, pausedReason: "billing", oldStatus: "canceled", newStatus: "canceled" });
    expect(d.pause).toBe(false);
    expect(d.warnAdmin).toBeNull();
  });

  it("labels statuses in plain English", () => {
    expect(subscriptionLabel(null)).toBe("No subscription");
    expect(subscriptionLabel("active")).toBe("Active");
    expect(subscriptionLabel("active", true)).toBe("Cancelling at period end");
    expect(subscriptionLabel("past_due")).toBe("Payment late");
    expect(subscriptionLabel("canceled")).toBe("Cancelled");
  });
});

describe("payment links", () => {
  it("work for 14 days, then expire", () => {
    const now = Date.now();
    const t = payToken("client-1", SECRET, now);
    expect(verifyToken(t, SECRET, now + 13 * 86400000)).toMatchObject({ t: "pay", c: "client-1" });
    expect(verifyToken(t, SECRET, now + 15 * 86400000)).toBeNull();
  });
  it("can't be edited to point at another client", () => {
    const t = payToken("client-1", SECRET);
    const [, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ t: "pay", c: "client-2", exp: Date.now() + 1e9 })).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`, SECRET)).toBeNull();
  });
});

describe("demo request form", () => {
  it("accepts a normal request", () => {
    const r = DemoInput.safeParse({ name: "Dave", business_name: "Dave's Discos", email: " Dave@Example.com ", business_type: "dj", phone: "", message: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe("dave@example.com");
      expect(r.data.phone).toBeNull();
      expect(r.data.business_type).toBe("dj");
    }
  });
  it("needs a name, business and a real email", () => {
    expect(DemoInput.safeParse({ name: "", business_name: "x", email: "a@b.co" }).success).toBe(false);
    expect(DemoInput.safeParse({ name: "x", business_name: "", email: "a@b.co" }).success).toBe(false);
    expect(DemoInput.safeParse({ name: "x", business_name: "y", email: "nope" }).success).toBe(false);
  });
  it("ignores an unknown business type instead of failing", () => {
    const r = DemoInput.safeParse({ name: "x", business_name: "y", email: "a@b.co", business_type: "astronaut" });
    expect(r.success && r.data.business_type).toBeNull();
  });
});
