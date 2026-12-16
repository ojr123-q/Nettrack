/**
 * ONE-OFF STRIPE SETUP: creates your two products (Starter, Pro) and four
 * prices (monthly and annual for each) in Stripe, using the prices in
 * src/lib/plans.ts. Safe to run again: it skips anything that already exists.
 *
 *   npm run stripe:setup
 *
 * Run it once with your TEST key (sk_test_...) and again with your LIVE key
 * (sk_live_...) when you're ready to take real payments.
 *
 * Changing a price later: Stripe prices can't be edited. Change plans.ts, then
 * run this with --replace: it creates the new price and moves the lookup key
 * to it. Existing subscribers stay on their old price until you change them.
 */
import Stripe from "stripe";
import { lookupKey, PLANS, pricePence, type Interval, type PlanId } from "../src/lib/plans";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("STRIPE_SECRET_KEY is missing from .env.local");
  process.exit(1);
}
const stripe = new Stripe(key);
const replace = process.argv.includes("--replace");

async function product(plan: PlanId): Promise<string> {
  const { data: all } = await stripe.products.list({ limit: 100, active: true });
  const found = all.find((p) => p.metadata?.nettrack_plan === plan);
  if (found) return found.id;
  const p = await stripe.products.create({
    name: `Nettrack ${PLANS[plan].name}`,
    description: PLANS[plan].tagline,
    metadata: { nettrack_plan: plan },
  });
  console.log(`  created product ${p.name}`);
  return p.id;
}

async function price(plan: PlanId, interval: Interval, productId: string) {
  const lk = lookupKey(plan, interval);
  const amount = pricePence(plan, interval);
  const { data } = await stripe.prices.list({ lookup_keys: [lk], limit: 1 });
  const existing = data[0];
  if (existing && existing.unit_amount === amount && !replace) {
    console.log(`  ✓ ${lk}: £${amount / 100} already set up`);
    return;
  }
  if (existing && existing.unit_amount !== amount && !replace) {
    console.log(`  ! ${lk} exists at £${(existing.unit_amount ?? 0) / 100}, but plans.ts says £${amount / 100}. Run with --replace to switch.`);
    return;
  }
  await stripe.prices.create({
    product: productId,
    currency: "gbp",
    unit_amount: amount,
    recurring: { interval },
    lookup_key: lk,
    transfer_lookup_key: true, // moves the key from the old price, if any
    tax_behavior: "inclusive",
  });
  console.log(`  created ${lk}: £${amount / 100} per ${interval}`);
}

async function main() {
  console.log(`Setting up Stripe (${key!.startsWith("sk_live") ? "LIVE" : "test"} mode)…`);
  for (const plan of Object.keys(PLANS) as PlanId[]) {
    const productId = await product(plan);
    for (const interval of ["month", "year"] as Interval[]) await price(plan, interval, productId);
  }
  console.log("\nDone. Next: set up the Customer Portal and the webhook (README → Stripe).");
}
main().catch((e) => {
  console.error("Stripe setup failed:", e.message);
  process.exit(1);
});
