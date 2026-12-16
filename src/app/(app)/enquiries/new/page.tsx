import { requireViewer } from "@/lib/auth";
import { userDb } from "@/lib/supabase/server";
import { Empty, Page } from "@/components/ui";
import { NewEnquiryForm } from "./form";

export default async function NewEnquiryPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requireViewer();
  const { client } = await searchParams;
  const db = await userDb();
  const { data } = await db.from("clients").select("id, business_name").order("business_name");
  return (
    <Page title="Add an enquiry">
      {(data ?? []).length === 0 ? <Empty>Create a client first.</Empty> : <NewEnquiryForm clients={data ?? []} defaultClient={client} />}
    </Page>
  );
}
