/** Admin Logs: failed sends (with a Retry button) and recent errors/warnings. */
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { loadHealth } from "@/lib/health";
import { userDb } from "@/lib/supabase/server";
import { buttonClass, Card, Empty, Notice, Page } from "@/components/ui";
import { retryMessageAction, retryTextAction, runNowAction } from "./actions";

const fmt = (ts: string) =>
  new Date(ts).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

export default async function LogsPage() {
  await requireAdmin();
  const db = await userDb();
  const [{ data: failed }, { data: events }, { data: clients }, { count: queued }, { data: failedTexts }] = await Promise.all([
    db.from("messages").select("id, client_id, enquiry_id, kind, error, attempts, updated_at").eq("status", "failed")
      .order("updated_at", { ascending: false }).limit(50),
    db.from("system_events").select("*").order("created_at", { ascending: false }).limit(100),
    db.from("clients").select("id, business_name"),
    db.from("messages").select("id", { count: "exact", head: true }).in("status", ["scheduled", "approved"])
      .lte("scheduled_for", new Date().toISOString()),
    db.from("texts").select("id, client_id, enquiry_id, kind, error, attempts, updated_at").eq("status", "failed")
      .order("updated_at", { ascending: false }).limit(50),
  ]);
  const health = await loadHealth(db);
  const name = new Map((clients ?? []).map((c) => [c.id as string, c.business_name as string]));

  return (
    <Page
      title="Logs"
      actions={<form action={runNowAction}><button className={buttonClass("secondary")}>Run due work now ({queued ?? 0})</button></form>}
    >
      <div className="mb-4 space-y-2">
        <Notice kind={env.testMode ? "warning" : "info"}>
          Test mode is <strong>{env.testMode ? "ON" : "OFF"}</strong>.{" "}
          {env.testMode ? `Every email goes to ${env.testEmail}.` : "Emails go to real couples and suppliers."}
          {" "}AI: <strong>{env.aiMock ? "mock templates (AI_MOCK=true)" : env.aiModel}</strong>.
          {" "}Email: <strong>{env.resendKey ? "Resend" : "dry run (no RESEND_API_KEY)"}</strong>.
        </Notice>
      </div>

      <h2 className="mb-2 text-lg font-bold">System health</h2>
      <Card className="mb-6 !p-0">
        <ul className="divide-y text-sm">
          {health.map((h) => (
            <li key={h.name} className="flex gap-2 p-3">
              <span aria-hidden>{h.level === "ok" ? "✅" : h.level === "warning" ? "⚠️" : "❌"}</span>
              <span><strong>{h.name}:</strong> {h.message}</span>
            </li>
          ))}
        </ul>
      </Card>

      <h2 className="mb-2 text-lg font-bold">Failed sends ({failed?.length ?? 0})</h2>
      {(failed ?? []).length === 0 ? (
        <Empty>No failed sends.</Empty>
      ) : (
        <div className="mb-6 space-y-2">
          {(failed ?? []).map((m) => (
            <Card key={m.id} className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm">
                <Link href={`/enquiries/${m.enquiry_id}`} className="font-semibold underline">{name.get(m.client_id)} · {m.kind.replace("_", " ")}</Link>
                <div className="text-red-700">{m.error}</div>
                <div className="text-xs text-gray-500">{m.attempts} attempts · {fmt(m.updated_at)}</div>
              </div>
              <form action={retryMessageAction}>
                <input type="hidden" name="messageId" value={m.id} />
                <button className={buttonClass("secondary")}>Retry</button>
              </form>
            </Card>
          ))}
        </div>
      )}

      {(failedTexts ?? []).length > 0 && (
        <>
          <h2 className="mb-2 mt-6 text-lg font-bold">Failed texts ({failedTexts!.length})</h2>
          <div className="mb-6 space-y-2">
            {failedTexts!.map((t) => (
              <Card key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">
                  <Link href={`/enquiries/${t.enquiry_id}`} className="font-semibold underline">{name.get(t.client_id)} · {t.kind.replace("_", " ")} text</Link>
                  <div className="text-red-700">{t.error}</div>
                  <div className="text-xs text-gray-500">{t.attempts} attempts · {fmt(t.updated_at)}</div>
                </div>
                <form action={retryTextAction}>
                  <input type="hidden" name="textId" value={t.id} />
                  <button className={buttonClass("secondary")}>Retry</button>
                </form>
              </Card>
            ))}
          </div>
        </>
      )}

      <h2 className="mb-2 mt-6 text-lg font-bold">Recent events</h2>
      {(events ?? []).length === 0 ? (
        <Empty>Nothing logged yet.</Empty>
      ) : (
        <Card className="!p-0">
          <ul className="divide-y text-sm">
            {(events ?? []).map((e) => (
              <li key={e.id} className="p-3">
                <span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-bold uppercase ${e.level === "error" ? "bg-red-100 text-red-700" : e.level === "warning" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600"}`}>{e.level}</span>
                <span className="text-gray-500">{fmt(e.created_at)} · {e.source}{e.client_id ? ` · ${name.get(e.client_id)}` : ""}</span>
                <div className="mt-1">{e.message}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}
