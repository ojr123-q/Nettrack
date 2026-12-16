/** Public enquiry form for one supplier: /f/<slug> */
import { notFound } from "next/navigation";
import { adminDb } from "@/lib/supabase/admin";
import { EnquiryForm } from "./form";

export default async function PublicFormPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ embed?: string }>;
}) {
  const { slug } = await params;
  const { embed } = await searchParams;
  // Only the public name is loaded here, nothing private.
  const { data } = await adminDb().from("clients").select("business_name").eq("slug", slug).maybeSingle();
  if (!data) notFound();
  // When the form was shown; the spam check rejects forms submitted within 3 seconds.
  // eslint-disable-next-line react-hooks/purity -- this page is rendered fresh for every visitor
  const loadedAt = Date.now();
  return (
    <main className={embed ? "p-1" : "mx-auto w-full max-w-lg px-4 py-8"}>
      {!embed && <h1 className="mb-4 text-2xl font-bold">Enquire with {data.business_name}</h1>}
      <EnquiryForm slug={slug} businessName={data.business_name} loadedAt={loadedAt} />
    </main>
  );
}
