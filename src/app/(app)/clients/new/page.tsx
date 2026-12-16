import { requireAdmin } from "@/lib/auth";
import { Page } from "@/components/ui";
import { ClientForm } from "../client-form";

export default async function NewClientPage() {
  await requireAdmin();
  return (
    <Page title="Onboard a new supplier">
      <p className="mb-4 text-gray-600">Fill this in with the supplier (about 10 minutes). Fields with * are required.</p>
      <ClientForm isAdmin />
    </Page>
  );
}
