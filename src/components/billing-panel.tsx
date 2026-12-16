/**
 * Billing box: current plan and status, plus either the plan picker (not
 * subscribed yet) or a "Manage billing" button (Stripe's portal).
 * Used on the supplier's Billing page and on your client page.
 */
import { checkoutAction, portalAction } from "@/app/(app)/billing/actions";
import { hasLiveSubscription } from "@/lib/billing";
import { env } from "@/lib/env";
import { PLANS, subscriptionLabel } from "@/lib/plans";
import type { Client } from "@/lib/types";
import { PlanPicker } from "./plan-picker";
import { buttonClass, Card, Notice } from "./ui";

function day(ts: string | null) {
  return ts ? new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }) : "";
}

export function BillingPanel({ client, paid, payLink, forAdmin }: { client: Client; paid?: boolean; payLink?: string; forAdmin?: boolean }) {
  if (!env.stripeConfigured) {
    // The admin gets the technical fix; a supplier just gets a friendly note.
    return <Card><Notice kind="warning">{forAdmin
      ? <>Billing isn&apos;t set up yet: add STRIPE_SECRET_KEY (see README → Stripe).</>
      : <>Online payments aren&apos;t switched on yet. We&apos;ll be in touch about billing, so there&apos;s nothing you need to do.</>}</Notice></Card>;
  }
  const live = hasLiveSubscription(client);
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold">Billing</h2>
      {paid && !live && <Notice kind="success">Thank you! Your payment went through. It can take a minute to show here; refresh the page.</Notice>}
      {client.paused_reason === "billing" && <Notice kind="error">Automations are paused because the subscription ended or wasn&apos;t paid. Subscribe again to switch them back on.</Notice>}
      {client.subscription_status === "past_due" && <Notice kind="warning">The last payment failed. Please update the card in “Manage billing”, or Stripe will retry automatically.</Notice>}
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-gray-500">Status</dt><dd className="font-semibold">{subscriptionLabel(client.subscription_status, client.cancel_at_period_end)}</dd>
        {client.subscription_status && <><dt className="text-gray-500">Plan</dt><dd>{PLANS[client.plan]?.name ?? client.plan}{client.billing_interval ? ` · ${client.billing_interval === "year" ? "annual" : "monthly"}` : ""}</dd></>}
        {live && client.current_period_end && <><dt className="text-gray-500">{client.cancel_at_period_end ? "Ends on" : "Renews on"}</dt><dd>{day(client.current_period_end)}</dd></>}
      </dl>
      {client.stripe_customer_id && (
        <form action={portalAction}>
          <input type="hidden" name="clientId" value={client.id} />
          <button className={buttonClass("secondary", "w-full")}>Manage billing (card, invoices, change plan, cancel)</button>
        </form>
      )}
      {!live && <PlanPicker action={checkoutAction} hidden={{ clientId: client.id }} current={client.plan} />}
      {payLink && !live && (
        <div className="text-sm">
          <div className="font-semibold">Or send them this payment link (works for 14 days, no login needed):</div>
          <p className="mt-1 break-all rounded-lg bg-brand-50 p-2 font-mono text-xs">{payLink}</p>
        </div>
      )}
    </Card>
  );
}
