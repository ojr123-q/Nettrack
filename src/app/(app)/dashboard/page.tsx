/**
 * Dashboard.
 *  - Admin: totals for this month, everything that needs attention, and a row per client.
 *  - Supplier: their own numbers and anything waiting for their approval.
 * Uses the logged-in person's database access, so suppliers only ever get their own rows.
 */
import { coupleLabel } from "@/lib/phone";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { formatDuration, formatPercent, startOfMonth, summarise, summariseByClient, type StatRow } from "@/lib/stats";
import { loadHealth } from "@/lib/health";
import { userDb } from "@/lib/supabase/server";
import { subscriptionLabel } from "@/lib/plans";
import { BUSINESS_TYPES, formatPounds, type Client, type DemoRequest, type Enquiry, type Message } from "@/lib/types";
import { markDemoHandledAction } from "./actions";
import { Card, Empty, LinkButton, Notice, Page, Stat } from "@/components/ui";

export default async function DashboardPage() {
  const viewer = await requireViewer();
  const db = await userDb();
  const since = startOfMonth().toISOString();

  const [clientsRes, monthRes, pendingRes, failedRes, attentionRes, demosRes] = await Promise.all([
    db.from("clients").select("*").order("business_name"),
    db.from("enquiries").select("client_id, received_at, first_reply_at, status, value_pence")
      .neq("consent_basis", "past_customer").gte("received_at", since),
    db.from("messages").select("id, enquiry_id, client_id, kind, created_at").eq("status", "pending_approval").order("created_at"),
    db.from("messages").select("id", { count: "exact", head: true }).eq("status", "failed"),
    db.from("enquiries").select("id, client_id, couple_name, phone, needs_attention").not("needs_attention", "is", null)
      .not("status", "in", "(booked,lost)").order("received_at", { ascending: false }).limit(10),
    // Only the admin can see these (Row Level Security); suppliers get an empty list.
    db.from("demo_requests").select("*").eq("handled", false).order("created_at", { ascending: false }).limit(10),
  ]);
  // Health check (admin only): anything that would stop emails going out.
  const problems = viewer.isAdmin ? (await loadHealth(db)).filter((c) => c.level === "problem") : [];
  const demos = (demosRes.data ?? []) as DemoRequest[];
  const clients = (clientsRes.data ?? []) as Client[];
  const rows = (monthRes.data ?? []) as StatRow[];
  const pending = (pendingRes.data ?? []) as Pick<Message, "id" | "enquiry_id" | "client_id" | "kind" | "created_at">[];
  const attention = (attentionRes.data ?? []) as Pick<Enquiry, "id" | "client_id" | "couple_name" | "needs_attention">[];
  const clientName = new Map(clients.map((c) => [c.id, c.business_name]));

  // Couple names for the "waiting for approval" list
  const enquiryIds = [...new Set(pending.map((p) => p.enquiry_id))];
  const { data: pendingEnq } = enquiryIds.length
    ? await db.from("enquiries").select("id, couple_name").in("id", enquiryIds)
    : { data: [] };
  const coupleName = new Map((pendingEnq ?? []).map((e) => [e.id as string, e.couple_name as string | null]));

  const total = summarise(rows);
  const perClient = summariseByClient(rows);
  const monthName = new Date().toLocaleDateString("en-GB", { month: "long", timeZone: "Europe/London" });

  return (
    <Page
      title={viewer.isAdmin ? "Dashboard" : `Hello${clients[0] ? `, ${clients[0].sign_off_name}` : ""}`}
      actions={viewer.isAdmin ? <LinkButton href="/clients/new">+ New client</LinkButton> : <LinkButton href="/pipeline">View enquiries</LinkButton>}
    >
      {problems.length > 0 && (
        <div className="mb-4">
          <Notice kind="error">
            <strong>Something needs fixing:</strong>
            <ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p.name}><strong>{p.name}:</strong> {p.message}</li>)}</ul>
            <Link href="/logs" className="mt-1 inline-block font-semibold underline">See System health on the Logs page</Link>
          </Notice>
        </div>
      )}
      {!viewer.isAdmin && clients.length === 0 && (
        <Empty>Your login isn&apos;t linked to a business yet. Please contact Nettrack support.</Empty>
      )}

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">{monthName} so far</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Enquiries" value={String(total.enquiries)} />
        <Stat label="Average reply time" value={formatDuration(total.avgReplyMinutes)} />
        <Stat label="Reply rate" value={formatPercent(total.replyRate)} />
        <Stat label="Bookings" value={String(total.bookings)} />
        <Stat label="Booked value" value={formatPounds(total.bookedValuePence)} />
      </div>

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold">Waiting for approval ({pending.length})</h2>
          {pending.length === 0 ? (
            <p className="text-sm text-gray-500">Nothing waiting. 🎉</p>
          ) : (
            <ul className="divide-y">
              {pending.slice(0, 10).map((p) => (
                <li key={p.id}>
                  <Link href={`/enquiries/${p.enquiry_id}`} className="flex justify-between gap-2 py-2 text-sm hover:text-brand-700">
                    <span className="font-semibold">{coupleName.get(p.enquiry_id) ?? "Couple"}</span>
                    <span className="text-gray-500">
                      {p.kind === "initial_reply" ? "First reply" : "Follow-up"}
                      {viewer.isAdmin ? ` · ${clientName.get(p.client_id)}` : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Needs a human ({attention.length})</h2>
          {viewer.isAdmin && (failedRes.count ?? 0) > 0 && (
            <p className="mb-2 text-sm">
              <Link href="/logs" className="font-semibold text-red-700 underline">{failedRes.count} failed send(s) – see Logs</Link>
            </p>
          )}
          {attention.length === 0 ? (
            <p className="text-sm text-gray-500">All clear.</p>
          ) : (
            <ul className="divide-y">
              {attention.map((e) => (
                <li key={e.id}>
                  <Link href={`/enquiries/${e.id}`} className="block py-2 text-sm hover:text-brand-700">
                    <span className="font-semibold">{coupleLabel(e)}</span>
                    {viewer.isAdmin && <span className="text-gray-500"> · {clientName.get(e.client_id)}</span>}
                    <span className="block text-gray-500">{e.needs_attention}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {viewer.isAdmin && demos.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-2 font-bold">New demo requests ({demos.length})</h2>
          <ul className="divide-y">
            {demos.map((d) => (
              <li key={d.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
                <div>
                  <span className="font-semibold">{d.business_name}</span>
                  <span className="text-gray-500"> · {d.name}{d.business_type ? ` · ${BUSINESS_TYPES[d.business_type as keyof typeof BUSINESS_TYPES] ?? d.business_type}` : ""}</span>
                  <div>
                    <a className="underline" href={`mailto:${d.email}`}>{d.email}</a>
                    {d.phone && <> · <a className="underline" href={`tel:${d.phone}`}>{d.phone}</a></>}
                  </div>
                  {d.message && <p className="text-gray-500">{d.message}</p>}
                </div>
                <form action={markDemoHandledAction}>
                  <input type="hidden" name="id" value={d.id} />
                  <button className="text-sm font-semibold text-brand-700 underline">Mark as done</button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {viewer.isAdmin && (
        <>
          <h2 className="mb-2 text-lg font-bold">Clients ({clients.length})</h2>
          {clients.length === 0 ? (
            <Empty>No clients yet. <Link className="underline" href="/clients/new">Onboard your first supplier</Link>.</Empty>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {clients.map((c) => {
                const s = perClient.get(c.id) ?? summarise([]);
                return (
                  <Card key={c.id}>
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div>
                        <Link href={`/clients/${c.id}`} className="font-bold hover:text-brand-700">{c.business_name}</Link>
                        <div className="text-xs text-gray-500">
                          {BUSINESS_TYPES[c.business_type]} · {c.reply_mode === "auto" ? "Auto-send" : "Approve first"}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {c.automations_paused && <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Paused</span>}
                        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${
                          c.subscription_status === "active" && !c.cancel_at_period_end ? "bg-green-100 text-green-800"
                            : c.subscription_status ? "bg-amber-100 text-amber-900" : "bg-gray-100 text-gray-600"
                        }`}>
                          {subscriptionLabel(c.subscription_status, c.cancel_at_period_end)}
                        </span>
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-1 text-sm">
                      <dt className="text-gray-500">Enquiries</dt><dd className="text-right font-semibold">{s.enquiries}</dd>
                      <dt className="text-gray-500">Avg reply</dt><dd className="text-right font-semibold">{formatDuration(s.avgReplyMinutes)}</dd>
                      <dt className="text-gray-500">Reply rate</dt><dd className="text-right font-semibold">{formatPercent(s.replyRate)}</dd>
                      <dt className="text-gray-500">Bookings</dt><dd className="text-right font-semibold">{s.bookings}</dd>
                      <dt className="text-gray-500">Booked value</dt><dd className="text-right font-semibold">{formatPounds(s.bookedValuePence)}</dd>
                    </dl>
                    <Link href={`/pipeline?client=${c.id}`} className="mt-3 block text-sm font-semibold text-brand-700">Open pipeline →</Link>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </Page>
  );
}
