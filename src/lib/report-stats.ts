/**
 * The figures in a supplier's monthly report.
 * Pure calculation (no database), so it's easy to test: the loader in
 * reports.ts fetches the rows and hands them to buildReport().
 */
import { summarise, type StatRow } from "./stats";
import { monthKey, monthName, type Month } from "./schedule";

export type BookingRow = { value_pence: number | null };
export type ReviewRow = { sent_at: string | null; reminder_sent_at: string | null; clicked_at: string | null };

export type ReportInput = {
  month: Month;
  /** Enquiries that ARRIVED during the month. */
  enquiries: StatRow[];
  /** Enquiries marked "Booked" during the month (they may have arrived earlier). */
  bookings: BookingRow[];
  /** Follow-up and closing emails sent during the month. */
  followUpsSent: number;
  /** Couples who replied to us during the month. */
  couplesReplied: number;
  /** Review requests with any activity during the month (the dates are checked here). */
  reviews: ReviewRow[];
  /** How many hours the supplier used to take to reply, before Nettrack (from their profile). */
  baselineReplyHours: number | null;
  /** Phase 4 (Pro): missed calls in the month, how many we texted back, and texts sent. */
  missedCalls?: number;
  missedCallsTextedBack?: number;
  textsSent?: number;
};

export type MonthlyReport = {
  month: string; // "2026-11-01"
  monthLabel: string; // "November 2026"
  enquiries: number;
  replied: number;
  replyRate: number | null;
  avgReplyMinutes: number | null;
  baselineReplyMinutes: number | null;
  /** e.g. 38 = "38 times faster than before". null when we can't compare. */
  timesFaster: number | null;
  followUpsSent: number;
  couplesReplied: number;
  bookings: number;
  bookedValuePence: number;
  reviewRequestsSent: number;
  reviewRemindersSent: number;
  reviewClicks: number;
  missedCalls: number;
  missedCallsTextedBack: number;
  textsSent: number;
};

/** Is this timestamp inside the month? (start inclusive, end exclusive) */
function inside(ts: string | null, start: Date, end: Date): boolean {
  if (!ts) return false;
  const t = new Date(ts).getTime();
  return t >= start.getTime() && t < end.getTime();
}

export function buildReport(input: ReportInput, bounds: { start: Date; end: Date }): MonthlyReport {
  const s = summarise(input.enquiries);
  const baselineMinutes = input.baselineReplyHours != null && input.baselineReplyHours > 0
    ? input.baselineReplyHours * 60
    : null;
  const timesFaster =
    baselineMinutes != null && s.avgReplyMinutes != null && s.avgReplyMinutes > 0
      ? Math.round(baselineMinutes / Math.max(s.avgReplyMinutes, 1))
      : null;

  return {
    month: monthKey(input.month),
    monthLabel: monthName(input.month),
    enquiries: s.enquiries,
    replied: s.replied,
    replyRate: s.replyRate,
    avgReplyMinutes: s.avgReplyMinutes,
    baselineReplyMinutes: baselineMinutes,
    timesFaster: timesFaster != null && timesFaster >= 2 ? timesFaster : null,
    followUpsSent: input.followUpsSent,
    couplesReplied: input.couplesReplied,
    bookings: input.bookings.length,
    bookedValuePence: input.bookings.reduce((sum, b) => sum + (b.value_pence ?? 0), 0),
    reviewRequestsSent: input.reviews.filter((r) => inside(r.sent_at, bounds.start, bounds.end)).length,
    reviewRemindersSent: input.reviews.filter((r) => inside(r.reminder_sent_at, bounds.start, bounds.end)).length,
    reviewClicks: input.reviews.filter((r) => inside(r.clicked_at, bounds.start, bounds.end)).length,
    missedCalls: input.missedCalls ?? 0,
    missedCallsTextedBack: input.missedCallsTextedBack ?? 0,
    textsSent: input.textsSent ?? 0,
  };
}
