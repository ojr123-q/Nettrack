/**
 * The Stripe webhook only accepts events genuinely signed by Stripe.
 * (Uses Stripe's own test helper to sign a fake event; no network needed.)
 */
import { beforeAll, describe, expect, it } from "vitest";
import Stripe from "stripe";

const WEBHOOK_SECRET = "whsec_test_secret_for_unit_tests";

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
});

const payload = JSON.stringify({
  id: "evt_test_1",
  object: "event",
  type: "customer.subscription.deleted",
  data: { object: { id: "sub_1", object: "subscription" } },
});

function sign(body: string, secret = WEBHOOK_SECRET) {
  return new Stripe("sk_test_dummy").webhooks.generateTestHeaderString({ payload: body, secret });
}

describe("Stripe webhook signature", () => {
  it("accepts an event signed with our webhook secret", async () => {
    const { verifyStripeEvent } = await import("@/lib/billing");
    const event = verifyStripeEvent(payload, sign(payload));
    expect(event.id).toBe("evt_test_1");
    expect(event.type).toBe("customer.subscription.deleted");
  });

  it("rejects an event signed with a different secret", async () => {
    const { verifyStripeEvent } = await import("@/lib/billing");
    expect(() => verifyStripeEvent(payload, sign(payload, "whsec_someone_else"))).toThrow();
  });

  it("rejects an event that was changed after signing", async () => {
    const { verifyStripeEvent } = await import("@/lib/billing");
    const header = sign(payload);
    const tampered = payload.replace("customer.subscription.deleted", "customer.subscription.created");
    expect(() => verifyStripeEvent(tampered, header)).toThrow();
  });

  it("rejects a request with no signature at all", async () => {
    const { verifyStripeEvent } = await import("@/lib/billing");
    expect(() => verifyStripeEvent(payload, null)).toThrow(/Missing Stripe signature/);
  });
});
