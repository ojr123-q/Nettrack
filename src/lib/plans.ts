/**
 * YOUR PRICES AND PLANS – edit this file to change what's on the pricing page.
 *
 * Prices are in pence. Annual = 10 × monthly ("2 months free").
 * The Stripe prices are found by their "lookup key" (e.g. nettrack_pro_annual),
 * which `npm run stripe:setup` creates for you, so you never copy price IDs around.
 *
 * Pure data and small functions (no Stripe calls), so it's easy to test.
 */

export type PlanId = "starter" | "pro";
export type Interval = "month" | "year";

export type Plan = {
  id: PlanId;
  name: string;
  monthlyPence: number;
  tagline: string;
  features: string[];
};

export const PLANS: Record<PlanId, Plan> = {
  starter: {
    id: "starter",
    name: "Starter",
    monthlyPence: 15000,
    tagline: "Never miss or lose an enquiry again",
    features: [
      "Instant personal reply to every enquiry, in your voice",
      "Website enquiry form + forwarding address for Hitched, Bridebook and your inbox",
      "Automatic follow-ups until they book or say no",
      "Approve replies from your phone, or let them send automatically",
      "Review requests after every wedding",
      "Pipeline dashboard and a monthly report",
      "Set up for you on one call",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    monthlyPence: 25000,
    tagline: "For busy suppliers who want every lead covered",
    features: [
      "Everything in Starter",
      "Text messages alongside your replies, so couples see them fast",
      "Missed-call text-back: every missed call gets a text within a minute",
      "Monthly social media video ideas and captions, written in your voice",
      "Priority support: same working day",
    ],
  },
};

/** Pro-only features (texts, missed calls, content ideas). */
export function isPro(client: { plan: string }): boolean {
  return client.plan === "pro";
}

/** Annual price: 12 months for the price of 10. */
export function annualPence(plan: PlanId): number {
  return PLANS[plan].monthlyPence * 10;
}

export function pricePence(plan: PlanId, interval: Interval): number {
  return interval === "year" ? annualPence(plan) : PLANS[plan].monthlyPence;
}

/** The lookup key used to find the price in Stripe, e.g. "nettrack_starter_monthly". */
export function lookupKey(plan: PlanId, interval: Interval): string {
  return `nettrack_${plan}_${interval === "year" ? "annual" : "monthly"}`;
}

/** Read a lookup key back. Returns null for anything that isn't one of ours. */
export function fromLookupKey(key: string | null | undefined): { plan: PlanId; interval: Interval } | null {
  const m = /^nettrack_(starter|pro)_(monthly|annual)$/.exec(key ?? "");
  if (!m) return null;
  return { plan: m[1] as PlanId, interval: m[2] === "annual" ? "year" : "month" };
}

export function isPlanId(x: unknown): x is PlanId {
  return x === "starter" || x === "pro";
}
export function isInterval(x: unknown): x is Interval {
  return x === "month" || x === "year";
}

// ---------------------------------------------------------------------------
// What to do when a client's subscription changes
// ---------------------------------------------------------------------------

/** Stripe statuses where the client is paid up (or on a trial). */
const GOOD = ["active", "trialing"];
/** Payment is late but Stripe is still retrying: keep working, but warn you. */
const LATE = ["past_due"];
/** Cancelled or given up on: stop all automations. */
const STOPPED = ["canceled", "unpaid", "incomplete_expired", "paused"];

export type BillingDecision = {
  pause: boolean; // switch automations off
  resume: boolean; // switch automations back on (only if WE paused them for billing)
  warnAdmin: string | null; // email you about it
};

/**
 * Decide what to do with a client's automations when their subscription status changes.
 * - Cancelled / unpaid → pause (and tell you).
 * - Back to active after a billing pause → resume. We never undo a pause YOU made.
 */
export function billingDecision(opts: {
  businessName: string;
  oldStatus: string | null;
  newStatus: string;
  paused: boolean;
  pausedReason: "admin" | "billing" | null;
}): BillingDecision {
  const { businessName, oldStatus, newStatus, paused, pausedReason } = opts;
  if (STOPPED.includes(newStatus)) {
    return {
      pause: !paused,
      resume: false,
      warnAdmin: oldStatus !== newStatus
        ? `${businessName}'s subscription is now "${newStatus}". Their automations have been paused.`
        : null,
    };
  }
  if (GOOD.includes(newStatus)) {
    return {
      pause: false,
      resume: paused && pausedReason === "billing",
      warnAdmin: paused && pausedReason === "billing"
        ? `${businessName} is paying again (subscription "${newStatus}"). Their automations have been switched back on.`
        : null,
    };
  }
  if (LATE.includes(newStatus) && oldStatus !== newStatus) {
    return { pause: false, resume: false, warnAdmin: `${businessName}'s payment is late (subscription "past due"). Stripe will retry; automations are still running.` };
  }
  return { pause: false, resume: false, warnAdmin: null };
}

/** Plain-English label for the admin pages. */
export function subscriptionLabel(status: string | null, cancelAtPeriodEnd = false): string {
  if (!status) return "No subscription";
  if (cancelAtPeriodEnd && GOOD.includes(status)) return "Cancelling at period end";
  return (
    {
      active: "Active",
      trialing: "Free trial",
      past_due: "Payment late",
      unpaid: "Unpaid",
      canceled: "Cancelled",
      incomplete: "Payment not finished",
      incomplete_expired: "Payment never finished",
      paused: "Paused in Stripe",
    } as Record<string, string>
  )[status] ?? status;
}
