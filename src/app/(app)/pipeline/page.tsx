/**
 * The pipeline: every enquiry, as a board (columns by status) or a list.
 * On a phone the board scrolls sideways one column at a time.
 */
import { coupleLabel } from "@/lib/phone";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { userDb } from "@/lib/supabase/server";
import { formatPounds, formatWeddingDate, STATUSES, type Client, type Enquiry, type EnquiryStatus } from "@/lib/types";
import { Card, Empty, LinkButton, Page, StatusBadge } from "@/components/ui";

type SearchParams = Promise<{ view?: string; client?: string }>;

export default async function PipelinePage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireViewer();
  const { view = "board", client: clientFilter } = await searchParams;
  const db = await userDb();

  const { data: clients } = await db.from("clients").select("id, business_name").order("business_name");
  let q = db
    .from("enquiries")
    .select("id, client_id, couple_name, phone, wedding_date, venue, status, value_pence, received_at, needs_attention, source")
    .order("received_at", { ascending: false })
    .limit(500);
  if (clientFilter) q = q.eq("client_id", clientFilter);
  const { data } = await q;
  const enquiries = (data ?? []) as Enquiry[];
  const names = new Map(((clients ?? []) as Pick<Client, "id" | "business_name">[]).map((c) => [c.id, c.business_name]));
  const qs = (v: string) => `/pipeline?view=${v}${clientFilter ? `&client=${clientFilter}` : ""}`;

  return (
    <Page
      title={clientFilter ? `Pipeline – ${names.get(clientFilter) ?? ""}` : "Pipeline"}
      actions={<LinkButton href={`/enquiries/new${clientFilter ? `?client=${clientFilter}` : ""}`}>+ Add enquiry</LinkButton>}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={qs("board")} className={`rounded-lg px-3 py-2 text-sm font-semibold ${view === "board" ? "bg-brand-600 text-white" : "bg-white border"}`}>Board</Link>
        <Link href={qs("list")} className={`rounded-lg px-3 py-2 text-sm font-semibold ${view === "list" ? "bg-brand-600 text-white" : "bg-white border"}`}>List</Link>
        {viewer.isAdmin && (
          <form className="ml-auto flex gap-2" action="/pipeline">
            <input type="hidden" name="view" value={view} />
            <select name="client" defaultValue={clientFilter ?? ""} className="!w-auto">
              <option value="">All clients</option>
              {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
            </select>
            <button className="rounded-lg border bg-white px-3 text-sm font-semibold">Filter</button>
          </form>
        )}
      </div>

      {enquiries.length === 0 ? (
        <Empty>No enquiries yet.</Empty>
      ) : view === "list" ? (
        <div className="space-y-2">
          {enquiries.map((e) => (
            <EnquiryCard key={e.id} e={e} clientName={viewer.isAdmin ? names.get(e.client_id) : undefined} showStatus />
          ))}
        </div>
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4">
          {(Object.keys(STATUSES) as EnquiryStatus[]).map((status) => {
            const items = enquiries.filter((e) => e.status === status);
            const value = items.reduce((s, e) => s + (e.value_pence ?? 0), 0);
            return (
              <section key={status} className="w-[85vw] max-w-xs shrink-0 snap-start rounded-2xl bg-gray-100 p-2 sm:w-72">
                <h2 className="mb-2 flex justify-between px-1 text-sm font-bold">
                  <span>{STATUSES[status]} ({items.length})</span>
                  <span className="text-gray-500">{value ? formatPounds(value) : ""}</span>
                </h2>
                <div className="space-y-2">
                  {items.map((e) => (
                    <EnquiryCard key={e.id} e={e} clientName={viewer.isAdmin ? names.get(e.client_id) : undefined} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </Page>
  );
}

function EnquiryCard({ e, clientName, showStatus }: { e: Enquiry; clientName?: string; showStatus?: boolean }) {
  return (
    <Link href={`/enquiries/${e.id}`} className="block">
      <Card className="!p-3 hover:border-brand-600">
        <div className="flex items-start justify-between gap-2">
          <span className="font-semibold">{coupleLabel(e)}</span>
          <span className="text-sm font-semibold">{e.value_pence ? formatPounds(e.value_pence) : ""}</span>
        </div>
        <div className="text-sm text-gray-600">{formatWeddingDate(e.wedding_date)}{e.venue ? ` · ${e.venue}` : ""}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
          {showStatus && <StatusBadge status={e.status} />}
          {clientName && <span>{clientName}</span>}
          <span>via {e.source}</span>
          {e.needs_attention && <span className="font-semibold text-amber-700">⚠ needs attention</span>}
        </div>
      </Card>
    </Link>
  );
}
