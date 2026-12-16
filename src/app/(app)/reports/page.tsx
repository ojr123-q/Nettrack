/**
 * Monthly reports: the same figures that get emailed on the 1st, for any month.
 * Suppliers see their own; the admin picks a client and can (re)send the email.
 * Uses the logged-in person's database access, so Row Level Security applies.
 */
import { requireViewer } from "@/lib/auth";
import { reportLines } from "@/lib/email/templates";
import { loadReport } from "@/lib/reports";
import { monthKey, monthName, parseMonth, previousMonth, type Month } from "@/lib/schedule";
import { userDb } from "@/lib/supabase/server";
import type { Client, MonthlyReportRow } from "@/lib/types";
import { buttonClass, Card, Empty, Notice, Page } from "@/components/ui";
import { SendReportButton } from "./send-button";

/** The last 12 months, newest first, starting with last month. */
function recentMonths(): Month[] {
  const out: Month[] = [];
  let m = previousMonth();
  for (let i = 0; i < 12; i++) {
    out.push(m);
    m = m.month === 1 ? { year: m.year - 1, month: 12 } : { year: m.year, month: m.month - 1 };
  }
  return out;
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string; client?: string }> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const db = await userDb();
  const { data } = await db.from("clients").select("*").order("business_name");
  const clients = (data ?? []) as Client[];
  if (clients.length === 0) return <Page title="Reports"><Empty>No clients yet.</Empty></Page>;

  const months = recentMonths();
  const month = parseMonth(sp.month) ?? months[0];
  const client = clients.find((c) => c.id === sp.client) ?? clients[0];
  const [report, { data: sentRow }] = await Promise.all([
    loadReport(db, client, month),
    db.from("monthly_reports").select("*").eq("client_id", client.id).eq("month", monthKey(month)).maybeSingle(),
  ]);
  const sent = sentRow as MonthlyReportRow | null;

  return (
    <Page title="Monthly reports">
      <form className="mb-4 grid gap-3 sm:grid-cols-3">
        {viewer.isAdmin && (
          <select name="client" defaultValue={client.id} aria-label="Client">
            {clients.map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
          </select>
        )}
        <select name="month" defaultValue={monthKey(month).slice(0, 7)} aria-label="Month">
          {months.map((m) => <option key={monthKey(m)} value={monthKey(m).slice(0, 7)}>{monthName(m)}</option>)}
        </select>
        <button className={buttonClass("secondary")}>Show</button>
      </form>

      <Card className="mb-4">
        <h2 className="mb-1 text-lg font-bold">{client.business_name}: {report.monthLabel}</h2>
        <table className="w-full text-sm">
          <tbody>
            {reportLines(report).map((l) => (
              <tr key={l.label} className="border-b border-gray-100 last:border-0">
                <td className="py-3 pr-2 text-gray-600">
                  {l.label}
                  {l.note && <div className="text-xs text-gray-400">{l.note}</div>}
                </td>
                <td className="py-3 text-right text-lg font-bold">{l.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-bold">Email</h2>
        {sent?.status === "sent" ? (
          <Notice kind="success">
            Emailed to {sent.sent_to} on {new Date(sent.sent_at!).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" })}.
          </Notice>
        ) : sent?.status === "failed" ? (
          <Notice kind="error">Sending failed: {sent.error}</Notice>
        ) : (
          <p className="text-sm text-gray-500">Not emailed yet. Reports go out automatically from 9am on the 1st of each month.</p>
        )}
        {viewer.isAdmin && (
          <SendReportButton clientId={client.id} month={monthKey(month)} label={sent?.status === "sent" ? "Send it again" : "Send this report now"} />
        )}
      </Card>
    </Page>
  );
}
