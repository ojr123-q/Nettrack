/** "My details": a supplier edits their own profile. */
import { requireViewer } from "@/lib/auth";
import { userDb } from "@/lib/supabase/server";
import type { Client } from "@/lib/types";
import { Empty, Page } from "@/components/ui";
import { ClientForm } from "../clients/client-form";

export default async function SettingsPage() {
  const viewer = await requireViewer();
  const db = await userDb();
  // Row Level Security means this only ever returns their own business.
  const { data } = await db.from("clients").select("*").order("business_name").limit(1).maybeSingle();
  if (!data) return <Page title="My details"><Empty>No business linked to this login.</Empty></Page>;
  return (
    <Page title="My details">
      <p className="mb-4 text-gray-600">Keep this up to date: the AI only ever uses what&apos;s written here.</p>
      <ClientForm client={data as Client} isAdmin={viewer.isAdmin} />
    </Page>
  );
}
