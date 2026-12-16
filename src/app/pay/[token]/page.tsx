/**
 * Payment link you send a new client (from their page in your dashboard).
 * They choose a plan and pay with Stripe, without needing to log in.
 * The link is signed and expires after 14 days.
 */
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { hasLiveSubscription, startCheckout } from "@/lib/billing";
import { env } from "@/lib/env";
import { audit } from "@/lib/log";
import { isInterval, isPlanId } from "@/lib/plans";
import { adminDb } from "@/lib/supabase/admin";
import { verifyToken } from "@/lib/tokens";
import type { Client } from "@/lib/types";
import { PlanPicker } from "@/components/plan-picker";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Subscribe to Nettrack", robots: { index: false } };

async function clientFor(token: string): Promise<Client | null> {
  const p = verifyToken(token, env.appSecret);
  if (!p || p.t !== "pay") return null;
  const { data } = await adminDb().from("clients").select("*").eq("id", p.c).maybeSingle();
  return (data as Client) ?? null;
}

export default async function PayPage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { token } = await params;
  const { done } = await searchParams;
  const client = await clientFor(token);

  async function pay(form: FormData) {
    "use server";
    const c = await clientFor(token);
    const plan = form.get("plan");
    const interval = form.get("interval");
    if (!c || !isPlanId(plan) || !isInterval(interval)) throw new Error("This payment link isn't valid.");
    const back = `${env.appUrl}/pay/${token}`;
    const url = await startCheckout(c, plan, interval, { success: `${back}?done=1`, cancel: back });
    await audit({ clientId: c.id, actor: "client:payment-link", action: "billing.checkout_started", details: { plan, interval } });
    redirect(url);
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10">
      <h1 className="text-2xl font-bold">Nettrack</h1>
      {!client ? (
        <Notice kind="error">This payment link isn&apos;t valid or has expired. Please ask for a new one.</Notice>
      ) : done || hasLiveSubscription(client) ? (
        <Notice kind="success">
          Thank you, {client.sign_off_name}! {client.business_name} is all set. You&apos;ll get a receipt from Stripe by email.
          You can manage your subscription any time from Billing when you log in.
        </Notice>
      ) : (
        <>
          <p>Choose a plan for <strong>{client.business_name}</strong>.</p>
          {env.stripeConfigured ? <PlanPicker action={pay} current={client.plan} /> : <Notice kind="warning">Payments aren&apos;t switched on yet.</Notice>}
        </>
      )}
    </main>
  );
}
