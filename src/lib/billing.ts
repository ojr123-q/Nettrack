/**
 * BILLING WITH STRIPE (Phase 3)
 *
 *   startCheckout()      → a Stripe Checkout page where the client enters their card
 *   openBillingPortal()  → Stripe's own page to change plan, update card, see invoices, cancel
 *   handleStripeEvent()  → Stripe tells us what happened (via the webhook) and we update the client:
 *                            - subscription started/changed → save plan, status, renewal date
 *                            - payment failed               → email you a warning
 *                            - cancelled / unpaid           → pause their automations (and tell you)
 *                            - paying again                 → switch automations back on
 *
 * We NEVER see or store card details: Stripe handles all of that.
 */
import "server-only";
import Stripe from "stripe";
import { sendEmail } from "./email/send";
import { env } from "./env";
import { audit, errorText, logEvent } from "./log";
import { billingDecision, fromLookupKey, lookupKey, type Interval, type PlanId } from "./plans";
import { adminDb } from "./supabase/admin";
import type { Client } from "./types";

let _stripe: Stripe | null = null;
export function stripe(): Stripe {
  _stripe ??= new Stripe(env.stripeKey);
  return _stripe;
}

/** Find our Stripe price by its lookup key (created by `npm run stripe:setup`). */
async function findPrice(plan: PlanId, interval: Interval): Promise<Stripe.Price> {
  const key = lookupKey(plan, interval);
  const { data } = await stripe().prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (!data[0]) throw new Error(`No Stripe price called "${key}". Run \`npm run stripe:setup\` first (see README).`);
  return data[0];
}

/** Make sure the client has a Stripe customer, and return its id. */
async function ensureCustomer(client: Client): Promise<string> {
  if (client.stripe_customer_id) return client.stripe_customer_id;
  const customer = await stripe().customers.create(
    {
      email: client.contact_email,
      name: client.business_name,
      metadata: { client_id: client.id, slug: client.slug },
    },
    { idempotencyKey: `customer-${client.id}` },
  );
  // Only save it if nobody else saved one a moment ago.
  await adminDb().from("clients").update({ stripe_customer_id: customer.id }).eq("id", client.id).is("stripe_customer_id", null);
  const { data } = await adminDb().from("clients").select("stripe_customer_id").eq("id", client.id).single();
  return (data?.stripe_customer_id as string) ?? customer.id;
}

/** True when this client already has a subscription that's running (so they should use the portal instead). */
export function hasLiveSubscription(client: Pick<Client, "subscription_status">): boolean {
  return ["active", "trialing", "past_due"].includes(client.subscription_status ?? "");
}

/** Create a Stripe Checkout page for this client. Returns the URL to send them to. */
export async function startCheckout(client: Client, plan: PlanId, interval: Interval, urls: { success: string; cancel: string }): Promise<string> {
  if (hasLiveSubscription(client)) throw new Error("This business already has a subscription. Use “Manage billing” to change it.");
  const [price, customer] = await Promise.all([findPrice(plan, interval), ensureCustomer(client)]);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: client.id,
    line_items: [{ price: price.id, quantity: 1 }],
    subscription_data: { metadata: { client_id: client.id } },
    metadata: { client_id: client.id },
    allow_promotion_codes: true,
    billing_address_collection: "auto",
    success_url: urls.success,
    cancel_url: urls.cancel,
  });
  if (!session.url) throw new Error("Stripe didn't return a checkout page.");
  return session.url;
}

/** Stripe's billing portal: change plan, update card, download invoices, cancel. */
export async function openBillingPortal(client: Client, returnUrl: string): Promise<string> {
  if (!client.stripe_customer_id) throw new Error("This business hasn't subscribed yet.");
  const session = await stripe().billingPortal.sessions.create({ customer: client.stripe_customer_id, return_url: returnUrl });
  return session.url;
}

// ---------------------------------------------------------------------------
// Webhook events
// ---------------------------------------------------------------------------

/** Check the webhook really came from Stripe (throws if not). */
export function verifyStripeEvent(rawBody: string, signature: string | null): Stripe.Event {
  if (!signature) throw new Error("Missing Stripe signature");
  return stripe().webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
}

/** Process one event once. Returns a short description of what happened. */
export async function handleStripeEvent(event: Stripe.Event): Promise<string> {
  const db = adminDb();
  // Stripe sometimes sends the same event twice: remember the ones we've done.
  const { error: dupe } = await db.from("stripe_events").insert({ id: event.id, type: event.type });
  if (dupe?.code === "23505") return "already handled";
  if (dupe) throw new Error(`Could not record Stripe event: ${dupe.message}`);

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode !== "subscription" || !s.subscription) return "ignored (not a subscription)";
        const subId = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
        return await syncSubscription(subId, s.client_reference_id ?? s.metadata?.client_id ?? null);
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        return await syncSubscription(event.data.object.id, event.data.object.metadata?.client_id ?? null);
      case "invoice.payment_failed":
        return await paymentFailed(event.data.object);
      default:
        return `ignored (${event.type})`;
    }
  } catch (e) {
    // Forget the event so Stripe's automatic retry gets another go.
    await db.from("stripe_events").delete().eq("id", event.id);
    throw e;
  }
}

/** Find which of our clients a Stripe subscription belongs to. */
async function findClient(opts: { clientId?: string | null; customerId?: string | null; subscriptionId?: string | null }): Promise<Client | null> {
  const db = adminDb();
  for (const [col, val] of [
    ["id", opts.clientId],
    ["stripe_subscription_id", opts.subscriptionId],
    ["stripe_customer_id", opts.customerId],
  ] as const) {
    if (!val) continue;
    const { data } = await db.from("clients").select("*").eq(col, val).maybeSingle();
    if (data) return data as Client;
  }
  return null;
}

/**
 * Fetch the subscription fresh from Stripe (events can arrive out of order,
 * so we never trust an old copy) and copy what matters onto the client.
 */
export async function syncSubscription(subscriptionId: string, clientIdHint: string | null): Promise<string> {
  const sub = await stripe().subscriptions.retrieve(subscriptionId);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const client = await findClient({ clientId: sub.metadata?.client_id ?? clientIdHint, customerId, subscriptionId });
  if (!client) {
    await logEvent("warning", "stripe", `A Stripe subscription (${subscriptionId}) doesn't match any client`, { customer: customerId });
    return "no matching client";
  }
  // A newer subscription for this client wins over an old, cancelled one.
  if (client.stripe_subscription_id && client.stripe_subscription_id !== sub.id && sub.status === "canceled") {
    return "ignored (an older, cancelled subscription)";
  }

  const item = sub.items.data[0];
  const parsed = fromLookupKey(item?.price.lookup_key);
  const patch: Partial<Client> = {
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    subscription_status: sub.status,
    cancel_at_period_end: sub.cancel_at_period_end,
    current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    ...(parsed ? { plan: parsed.plan, billing_interval: parsed.interval } : {}),
  };

  const decision = billingDecision({
    businessName: client.business_name,
    oldStatus: client.subscription_status,
    newStatus: sub.status,
    paused: client.automations_paused,
    pausedReason: client.paused_reason,
  });
  if (decision.pause) {
    patch.automations_paused = true;
    patch.paused_reason = "billing";
  }
  if (decision.resume) {
    patch.automations_paused = false;
    patch.paused_reason = null;
  }

  const { error } = await adminDb().from("clients").update(patch).eq("id", client.id);
  if (error) throw new Error(`Could not save billing details: ${error.message}`);
  await audit({
    clientId: client.id, actor: "stripe", action: "billing.synced",
    details: { status: sub.status, plan: patch.plan ?? client.plan, paused: decision.pause, resumed: decision.resume },
  });
  if (decision.warnAdmin) await warnAdmin(decision.warnAdmin, client.id);
  return `synced: ${sub.status}${decision.pause ? " (paused)" : ""}${decision.resume ? " (resumed)" : ""}`;
}

async function paymentFailed(invoice: Stripe.Invoice): Promise<string> {
  const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id ?? null;
  const subRef = invoice.parent?.subscription_details?.subscription ?? null;
  const subscriptionId = typeof subRef === "string" ? subRef : subRef?.id ?? null;
  const client = await findClient({ customerId, subscriptionId });
  const name = client?.business_name ?? `Stripe customer ${customerId}`;
  const amount = new Intl.NumberFormat("en-GB", { style: "currency", currency: (invoice.currency || "gbp").toUpperCase() })
    .format((invoice.amount_due ?? 0) / 100);
  await warnAdmin(
    `A payment of ${amount} from ${name} failed (attempt ${invoice.attempt_count ?? 1}). Stripe will retry automatically and email them. If it keeps failing their subscription will end and their automations will pause.`,
    client?.id ?? null,
  );
  return "payment failure reported";
}

/** Email you (and log it on the Logs page). */
async function warnAdmin(text: string, clientId: string | null) {
  await logEvent("warning", "billing", text, {}, clientId);
  try {
    await sendEmail({
      to: env.adminEmail,
      fromName: "Nettrack billing",
      fromLocalPart: "billing",
      subject: `Billing: ${text.slice(0, 70)}${text.length > 70 ? "…" : ""}`,
      text: `${text}\n\nSee the client in your dashboard: ${env.appUrl}/dashboard`,
      html: `<p style="font-family:Arial,sans-serif;font-size:15px">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p><p style="font-family:Arial,sans-serif"><a href="${env.appUrl}/dashboard">Open the dashboard</a></p>`,
    });
  } catch (e) {
    await logEvent("error", "billing", `Could not email you a billing warning: ${errorText(e)}`, {}, clientId);
  }
}
