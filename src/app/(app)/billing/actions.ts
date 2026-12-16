"use server";
/**
 * Billing buttons for logged-in people.
 * Permission check first (Row Level Security: can this person see this business?),
 * then the full record is loaded with the server key to talk to Stripe.
 */
import { redirect } from "next/navigation";
import { actorLabel, requireViewer } from "@/lib/auth";
import { openBillingPortal, startCheckout } from "@/lib/billing";
import { env } from "@/lib/env";
import { audit } from "@/lib/log";
import { isInterval, isPlanId } from "@/lib/plans";
import { adminDb } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";
import type { Client } from "@/lib/types";

async function allowedClient(clientId: string): Promise<Client> {
  const db = await userDb();
  const { data: visible } = await db.from("clients").select("id").eq("id", clientId).maybeSingle();
  if (!visible) throw new Error("You don't have access to this business.");
  const { data } = await adminDb().from("clients").select("*").eq("id", clientId).single();
  return data as Client;
}

/** Where to come back to after Stripe: the client page for you, the Billing page for suppliers. */
async function backTo(clientId: string) {
  const viewer = await requireViewer();
  return viewer.isAdmin ? `${env.appUrl}/clients/${clientId}` : `${env.appUrl}/billing`;
}

export async function checkoutAction(form: FormData) {
  const viewer = await requireViewer();
  const plan = form.get("plan");
  const interval = form.get("interval");
  if (!isPlanId(plan) || !isInterval(interval)) throw new Error("Choose a plan.");
  const client = await allowedClient(String(form.get("clientId")));
  const back = await backTo(client.id);
  const url = await startCheckout(client, plan, interval, { success: `${back}?paid=1`, cancel: back });
  await audit({ clientId: client.id, actor: actorLabel(viewer), action: "billing.checkout_started", details: { plan, interval } });
  redirect(url);
}

export async function portalAction(form: FormData) {
  await requireViewer();
  const client = await allowedClient(String(form.get("clientId")));
  redirect(await openBillingPortal(client, await backTo(client.id)));
}
