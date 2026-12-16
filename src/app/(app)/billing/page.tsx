/** Billing for a supplier: their plan, and buttons to subscribe or manage it in Stripe. */
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { userDb } from "@/lib/supabase/server";
import type { Client } from "@/lib/types";
import { BillingPanel } from "@/components/billing-panel";
import { Empty, Page } from "@/components/ui";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { paid } = await searchParams;
  // This page is the supplier's own billing. The admin manages each client's
  // billing on that client's page, so send them to the dashboard instead.
  const viewer = await requireViewer();
  if (viewer.isAdmin) redirect("/dashboard");
  const db = await userDb();
  // Row Level Security: a supplier only ever gets their own business.
  const { data } = await db.from("clients").select("*").order("business_name").limit(1).maybeSingle();
  if (!data) return <Page title="Billing"><Empty>No business linked to this login.</Empty></Page>;
  return (
    <Page title="Billing">
      <BillingPanel client={data as Client} paid={!!paid} />
    </Page>
  );
}
