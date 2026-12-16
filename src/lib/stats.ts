/**
 * Numbers for the dashboards (and, in Phase 2, the monthly reports).
 * Pure calculations: give it a list of enquiries, get the figures back.
 */
import { fromLondon, londonParts } from "./schedule";

export type StatRow = {
  client_id: string;
  received_at: string;
  first_reply_at: string | null;
  status: string;
  value_pence: number | null;
};

export type Summary = {
  enquiries: number;
  replied: number;
  replyRate: number | null; // 0..1
  avgReplyMinutes: number | null;
  bookings: number;
  bookedValuePence: number;
};

export function summarise(rows: StatRow[]): Summary {
  const replied = rows.filter((r) => r.first_reply_at);
  const minutes = replied.map(
    (r) => (new Date(r.first_reply_at!).getTime() - new Date(r.received_at).getTime()) / 60000,
  );
  const booked = rows.filter((r) => r.status === "booked");
  return {
    enquiries: rows.length,
    replied: replied.length,
    replyRate: rows.length ? replied.length / rows.length : null,
    avgReplyMinutes: minutes.length ? minutes.reduce((a, b) => a + b, 0) / minutes.length : null,
    bookings: booked.length,
    bookedValuePence: booked.reduce((sum, r) => sum + (r.value_pence ?? 0), 0),
  };
}

/** Group rows by client and summarise each. */
export function summariseByClient(rows: StatRow[]): Map<string, Summary> {
  const groups = new Map<string, StatRow[]>();
  for (const r of rows) groups.set(r.client_id, [...(groups.get(r.client_id) ?? []), r]);
  return new Map([...groups].map(([id, list]) => [id, summarise(list)]));
}

/** The 1st of this month, 00:00 UK time. */
export function startOfMonth(now = new Date()): Date {
  const p = londonParts(now);
  return fromLondon(p.year, p.month, 1, 0, 0);
}

/** "3 min", "2.5 hrs", "1.2 days" */
export function formatDuration(minutes: number | null): string {
  if (minutes == null) return "—";
  if (minutes < 1) return "under 1 min";
  if (minutes < 90) return `${Math.round(minutes)} min`;
  if (minutes < 48 * 60) return `${(minutes / 60).toFixed(1)} hrs`;
  return `${(minutes / 1440).toFixed(1)} days`;
}

export function formatPercent(x: number | null): string {
  return x == null ? "—" : `${Math.round(x * 100)}%`;
}
