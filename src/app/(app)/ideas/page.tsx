/**
 * Social content ideas (Pro): this month's video and post ideas for a
 * business, with captions ready to copy. Suppliers see their own; the admin
 * picks a client. Uses the logged-in person's access (Row Level Security).
 */
import { requireViewer } from "@/lib/auth";
import { SUPPLIER_GENERATIONS_PER_MONTH } from "@/lib/ideas";
import { isPro } from "@/lib/plans";
import { monthKey, monthName, thisMonth } from "@/lib/schedule";
import { userDb } from "@/lib/supabase/server";
import type { Client, ContentIdeasRow } from "@/lib/types";
import { Card, Empty, Notice, Page } from "@/components/ui";
import { CopyButton, RequestIdeasButton } from "./buttons";

export default async function IdeasPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const db = await userDb();
  const { data } = await db.from("clients").select("*").order("business_name");
  const all = (data ?? []) as Client[];
  const clients = viewer.isAdmin ? all.filter(isPro) : all;
  if (clients.length === 0) {
    return <Page title="Content ideas"><Empty>{viewer.isAdmin ? "No Pro clients yet. Content ideas are a Pro feature." : "No business linked to this login."}</Empty></Page>;
  }
  const client = clients.find((c) => c.id === sp.client) ?? clients[0];
  const month = thisMonth();

  if (!isPro(client)) {
    return (
      <Page title="Content ideas">
        <Card className="space-y-2">
          <h2 className="text-lg font-bold">Never wonder what to post again</h2>
          <p className="text-sm">On the Pro plan, every month you get 5 ready-to-film video and post ideas, with captions written in your voice and hashtags for your area. Just film, copy, post.</p>
          <p className="text-sm">Pro also includes text messages to couples and missed-call text-back. Get in touch to upgrade.</p>
        </Card>
      </Page>
    );
  }

  const { data: rowData } = await db.from("content_ideas").select("*")
    .eq("client_id", client.id).eq("month", monthKey(month)).maybeSingle();
  const row = rowData as ContentIdeasRow | null;
  const plan = row?.ideas && Array.isArray(row.ideas.ideas) ? row.ideas : null;
  const used = row?.generations ?? 0;
  const generating = row?.status === "generating";
  const limitReached = !viewer.isAdmin && used >= SUPPLIER_GENERATIONS_PER_MONTH;

  return (
    <Page title={`Content ideas: ${monthName(month)}`}>
      {viewer.isAdmin && (
        <form className="mb-4 flex gap-2">
          <select name="client" defaultValue={client.id} aria-label="Client">
            {clients.map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
          </select>
          <button className="rounded-lg border px-3 text-sm font-semibold">Show</button>
        </form>
      )}

      <div className="mb-4 space-y-2">
        {generating && <Notice kind="info">New ideas are being written. They usually appear within a few minutes: refresh this page.</Notice>}
        {row?.status === "failed" && <Notice kind="warning">The last attempt didn&apos;t work ({row.error}). We&apos;ll try again automatically, or press the button below.</Notice>}
        <RequestIdeasButton
          clientId={client.id}
          label={plan ? "Write a fresh set" : "Write this month's ideas"}
          disabled={generating || limitReached}
        />
        <p className="text-xs text-gray-500">
          {viewer.isAdmin
            ? `Sets written this month: ${used}.`
            : `${Math.max(0, SUPPLIER_GENERATIONS_PER_MONTH - used)} of ${SUPPLIER_GENERATIONS_PER_MONTH} fresh sets left this month.`}
          {" "}Ideas only: check anything factual before you post.
        </p>
      </div>

      {!plan ? (
        <Empty>No ideas for {monthName(month)} yet. They&apos;re written automatically at the start of each month.</Empty>
      ) : (
        <>
          <p className="mb-3 text-sm"><strong>Theme:</strong> {plan.theme}</p>
          <div className="space-y-4">
            {plan.ideas.map((idea, n) => (
              <Card key={n} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold">{n + 1}. {idea.title}</h2>
                  <span className="text-sm text-gray-500">{idea.format} · {idea.best_day}</span>
                </div>
                <p className="text-sm"><strong>Hook (first 3 seconds):</strong> {idea.hook}</p>
                <div className="text-sm">
                  <strong>What to film:</strong>
                  <ul className="ml-5 list-disc">{idea.shots.map((shot, i) => <li key={i}>{shot}</li>)}</ul>
                </div>
                <div className="rounded-lg bg-gray-50 p-3 text-sm">
                  <p className="whitespace-pre-wrap">{idea.caption}</p>
                  <p className="mt-2 text-brand-700">{idea.hashtags.join(" ")}</p>
                </div>
                <CopyButton text={`${idea.caption}\n\n${idea.hashtags.join(" ")}`} />
              </Card>
            ))}
          </div>
        </>
      )}
    </Page>
  );
}
