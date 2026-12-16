/** Billing for a supplier: their plan, and buttons to subscribe or manage it in Stripe. */
import { userDb } from "@/lib/supabase/server";
import type { Client } from "@/lib/types";
import { BillingPanel } from "@/components/billing-panel";
import { Empty, Page } from "@/components/ui";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { paid } = await searchParams;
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
