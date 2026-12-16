/**
 * Timing rules, all in UK time (Europe/London, which handles BST/GMT for us).
 *
 *  - Follow-ups go out N days after the first reply (default days 2, 5, 10, 21).
 *  - Follow-ups only go out between 08:00 and 20:00 UK time ("quiet hours").
 *  - The very first reply goes out straight away, any time of day.
 *
 * These are plain functions with no database access, so they're easy to test.
 */

export const QUIET_START_HOUR = 20; // 8pm: stop sending
export const QUIET_END_HOUR = 8; // 8am: start sending again
const TZ = "Europe/London";

type Parts = { year: number; month: number; day: number; hour: number; minute: number };

/** What the clock says in London at this moment. */
export function londonParts(date: Date): Parts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year), month: Number(p.month), day: Number(p.day),
    hour: Number(p.hour), minute: Number(p.minute),
  };
}

/** Turn a London wall-clock time into a real moment in time. */
export function fromLondon(year: number, month: number, day: number, hour: number, minute = 0): Date {
  // Guess as if London were UTC, then correct by London's offset at that moment.
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const p = londonParts(guess);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const offsetMs = asUtc - guess.getTime(); // 0 in winter, +1h in summer
  return new Date(guess.getTime() - offsetMs);
}

/** Is this moment inside sending hours (08:00–19:59 UK time)? */
export function isWithinSendingHours(date: Date): boolean {
  const { hour } = londonParts(date);
  return hour >= QUIET_END_HOUR && hour < QUIET_START_HOUR;
}

/**
 * If `date` falls in quiet hours, move it to the next 08:00 UK time.
 * A few random minutes are added so emails don't all go at exactly 8:00.
 */
export function nextSendingTime(date: Date, jitterMinutes = 0): Date {
  if (isWithinSendingHours(date)) return date;
  const p = londonParts(date);
  let target = fromLondon(p.year, p.month, p.day, QUIET_END_HOUR, jitterMinutes);
  if (p.hour >= QUIET_START_HOUR) {
    // after 8pm: next morning (add a day, then re-read the calendar date)
    const tomorrow = londonParts(new Date(target.getTime() + 24 * 3600 * 1000));
    target = fromLondon(tomorrow.year, tomorrow.month, tomorrow.day, QUIET_END_HOUR, jitterMinutes);
  }
  return target;
}

/**
 * When should follow-up number `step` (1-based) go out?
 * `followupDays` is the client's list, e.g. [2, 5, 10, 21], counted from the first reply.
 * Returns null when there are no more follow-ups.
 */
export function followUpTime(firstReplyAt: Date, followupDays: number[], step: number): Date | null {
  const days = [...followupDays].filter((d) => d > 0).sort((a, b) => a - b);
  const day = days[step - 1];
  if (day === undefined) return null;
  const raw = new Date(firstReplyAt.getTime() + day * 24 * 3600 * 1000);
  return nextSendingTime(raw, 3 + (step * 7) % 20);
}

/** Is this the last step (the "closing the file" message)? */
export function isClosingStep(followupDays: number[], step: number): boolean {
  return step === followupDays.filter((d) => d > 0).length;
}

/** Midnight today in London (used for the "max emails per couple per day" limit). */
export function startOfLondonDay(date: Date): Date {
  const p = londonParts(date);
  return fromLondon(p.year, p.month, p.day, 0, 0);
}

/** Midnight tomorrow + 8 hours, i.e. tomorrow 08:00 UK time. */
export function tomorrowMorning(date: Date): Date {
  const p = londonParts(new Date(date.getTime() + 24 * 3600 * 1000));
  return fromLondon(p.year, p.month, p.day, QUIET_END_HOUR, 5);
}

// ---------------------------------------------------------------------------
// Phase 2: review requests and monthly reports
// ---------------------------------------------------------------------------

/** One reminder goes this many days after the first review request (if they haven't clicked). */
export const REVIEW_REMINDER_DAYS = 7;

/** Add days to a YYYY-MM-DD date, giving another YYYY-MM-DD date. */
export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The day the review request is due: wedding date + the client's delay (default 7 days). */
export function reviewDueDate(weddingDate: string, delayDays: number): string {
  return addDays(weddingDate, delayDays);
}

/** A calendar month, e.g. { year: 2026, month: 11 } = November 2026. */
export type Month = { year: number; month: number };

/** The month before the one we're in now (UK time). On 1 Dec that's November. */
export function previousMonth(now = new Date()): Month {
  const p = londonParts(now);
  return p.month === 1 ? { year: p.year - 1, month: 12 } : { year: p.year, month: p.month - 1 };
}

/** The month we're in now (UK time). */
export function thisMonth(now = new Date()): Month {
  const p = londonParts(now);
  return { year: p.year, month: p.month };
}

/** Start (inclusive) and end (exclusive) of a month as real moments in time (UK midnight). */
export function monthBounds(m: Month): { start: Date; end: Date } {
  const next = m.month === 12 ? { year: m.year + 1, month: 1 } : { year: m.year, month: m.month + 1 };
  return { start: fromLondon(m.year, m.month, 1, 0, 0), end: fromLondon(next.year, next.month, 1, 0, 0) };
}

/** "2026-11-01" – how a month is stored in the database. */
export function monthKey(m: Month): string {
  return `${m.year}-${String(m.month).padStart(2, "0")}-01`;
}

/** Read "2026-11" or "2026-11-01" back into a Month (null if it isn't one). */
export function parseMonth(text: string | null | undefined): Month | null {
  const match = /^(\d{4})-(\d{2})(?:-01)?$/.exec(text ?? "");
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year: Number(match[1]), month } : null;
}

/** "November 2026" */
export function monthName(m: Month): string {
  return new Date(Date.UTC(m.year, m.month - 1, 15)).toLocaleDateString("en-GB", {
    month: "long", year: "numeric", timeZone: "UTC",
  });
}

/** Monthly reports go out from 09:00 UK time on the 1st (or as soon after as the scheduler runs). */
export function reportsAreDue(now = new Date()): boolean {
  const p = londonParts(now);
  return p.day > 1 || p.hour >= 9;
}
