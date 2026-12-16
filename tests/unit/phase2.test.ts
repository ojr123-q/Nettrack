/**
 * Phase 2: review requests and monthly reports (the parts with no database).
 */
import { describe, expect, it } from "vitest";
import {
  addDays, monthBounds, monthKey, monthName, parseMonth, previousMonth, reportsAreDue, reviewDueDate,
} from "@/lib/schedule";
import { buildReport, type ReportInput } from "@/lib/report-stats";
import { greetingName, monthlyReportEmail, reportLines, reviewRequestEmail } from "@/lib/email/templates";
import type { Client } from "@/lib/types";

const client = {
  id: "c1",
  slug: "daves-discos",
  business_name: "Dave's Discos",
  sign_off_name: "Dave",
  phone: "07700 900123",
  website: "https://example.com",
  email_signature: null,
  contact_email: "dave@example.com",
} as unknown as Client;

describe("review timing", () => {
  it("is due 7 days after the wedding by default, across month and year ends", () => {
    expect(reviewDueDate("2026-06-13", 7)).toBe("2026-06-20");
    expect(reviewDueDate("2026-06-28", 7)).toBe("2026-07-05");
    expect(reviewDueDate("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2028-02-27", 2)).toBe("2028-02-29"); // leap year
  });
  it("respects a client's own delay", () => {
    expect(reviewDueDate("2026-06-13", 14)).toBe("2026-06-27");
    expect(reviewDueDate("2026-06-13", 0)).toBe("2026-06-13");
  });
});

describe("months", () => {
  it("knows last month, including in January", () => {
    expect(previousMonth(new Date("2026-12-01T10:00:00Z"))).toEqual({ year: 2026, month: 11 });
    expect(previousMonth(new Date("2027-01-15T10:00:00Z"))).toEqual({ year: 2026, month: 12 });
  });
  it("uses UK time, not UTC (summer time)", () => {
    // 22:30 UTC on 31 July = 23:30 in London: still July, so "last month" is June.
    expect(previousMonth(new Date("2026-07-31T22:30:00Z"))).toEqual({ year: 2026, month: 6 });
    // 23:30 UTC on 31 July = 00:30 on 1 August in London: "last month" is July.
    expect(previousMonth(new Date("2026-07-31T23:30:00Z"))).toEqual({ year: 2026, month: 7 });
  });
  it("gives month boundaries at UK midnight (BST in summer, GMT in winter)", () => {
    const june = monthBounds({ year: 2026, month: 6 });
    expect(june.start.toISOString()).toBe("2026-05-31T23:00:00.000Z");
    expect(june.end.toISOString()).toBe("2026-06-30T23:00:00.000Z");
    const dec = monthBounds({ year: 2026, month: 12 });
    expect(dec.start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(dec.end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
  it("formats and reads months", () => {
    expect(monthKey({ year: 2026, month: 3 })).toBe("2026-03-01");
    expect(monthName({ year: 2026, month: 11 })).toBe("November 2026");
    expect(parseMonth("2026-11")).toEqual({ year: 2026, month: 11 });
    expect(parseMonth("2026-11-01")).toEqual({ year: 2026, month: 11 });
    expect(parseMonth("2026-13")).toBeNull();
    expect(parseMonth("nonsense")).toBeNull();
    expect(parseMonth(undefined)).toBeNull();
  });
  it("sends reports from 9am UK time on the 1st, not before", () => {
    expect(reportsAreDue(new Date("2026-12-01T08:59:00Z"))).toBe(false); // 08:59 GMT
    expect(reportsAreDue(new Date("2026-12-01T09:00:00Z"))).toBe(true);
    expect(reportsAreDue(new Date("2026-07-01T07:59:00Z"))).toBe(false); // 08:59 BST
    expect(reportsAreDue(new Date("2026-07-01T08:00:00Z"))).toBe(true); // 09:00 BST
    expect(reportsAreDue(new Date("2026-12-02T01:00:00Z"))).toBe(true); // missed the 1st: catch up
  });
});

describe("monthly report figures", () => {
  const month = { year: 2026, month: 11 };
  const bounds = monthBounds(month);
  const base: ReportInput = {
    month,
    enquiries: [
      { client_id: "c1", received_at: "2026-11-03T10:00:00Z", first_reply_at: "2026-11-03T10:02:00Z", status: "booked", value_pence: 95000 },
      { client_id: "c1", received_at: "2026-11-10T10:00:00Z", first_reply_at: "2026-11-10T10:04:00Z", status: "follow_up", value_pence: null },
      { client_id: "c1", received_at: "2026-11-20T10:00:00Z", first_reply_at: null, status: "new", value_pence: null },
    ],
    bookings: [{ value_pence: 95000 }, { value_pence: 120000 }],
    followUpsSent: 7,
    couplesReplied: 2,
    reviews: [
      { sent_at: "2026-11-05T10:00:00Z", reminder_sent_at: "2026-11-12T10:00:00Z", clicked_at: null },
      { sent_at: "2026-10-28T10:00:00Z", reminder_sent_at: null, clicked_at: "2026-11-02T10:00:00Z" },
      { sent_at: "2026-11-29T10:00:00Z", reminder_sent_at: "2026-12-06T10:00:00Z", clicked_at: null },
    ],
    baselineReplyHours: 18,
  };

  it("counts everything for the right month", () => {
    const r = buildReport(base, bounds);
    expect(r.month).toBe("2026-11-01");
    expect(r.monthLabel).toBe("November 2026");
    expect(r.enquiries).toBe(3);
    expect(r.replied).toBe(2);
    expect(r.avgReplyMinutes).toBe(3);
    expect(r.followUpsSent).toBe(7);
    expect(r.couplesReplied).toBe(2);
    // Bookings come from "booked this month", not "arrived this month".
    expect(r.bookings).toBe(2);
    expect(r.bookedValuePence).toBe(215000);
    // Only sends/reminders/clicks that happened in November.
    expect(r.reviewRequestsSent).toBe(2);
    expect(r.reviewRemindersSent).toBe(1);
    expect(r.reviewClicks).toBe(1);
  });

  it("compares reply time with before Nettrack", () => {
    const r = buildReport(base, bounds);
    expect(r.baselineReplyMinutes).toBe(18 * 60);
    expect(r.timesFaster).toBe(360); // 18 hours vs 3 minutes
    const line = reportLines(r).find((l) => l.label.startsWith("Average time"));
    expect(line?.note).toContain("360× faster");
  });

  it("copes with an empty month and no baseline", () => {
    const r = buildReport({ ...base, enquiries: [], bookings: [], reviews: [], followUpsSent: 0, couplesReplied: 0, baselineReplyHours: null }, bounds);
    expect(r.enquiries).toBe(0);
    expect(r.avgReplyMinutes).toBeNull();
    expect(r.timesFaster).toBeNull();
    expect(r.bookedValuePence).toBe(0);
    const email = monthlyReportEmail(client, r, "https://app.test/reports");
    expect(email.text).toContain("A quiet month");
  });

  it("puts the headline figures in the email", () => {
    const r = buildReport(base, bounds);
    const email = monthlyReportEmail(client, r, "https://app.test/reports?month=2026-11");
    expect(email.subject).toBe("Your Nettrack report for November 2026");
    expect(email.text).toContain("2 bookings worth £2,150 in November 2026");
    expect(email.text).toContain("Follow-ups sent: 7");
    expect(email.html).toContain("https://app.test/reports?month=2026-11");
  });
});

describe("review request email", () => {
  const opts = {
    client,
    enquiry: { couple_name: "Amy & Ben Smith", venue: "Hampton Manor" },
    reviewUrl: "https://app.test/rv/abc123",
    unsubscribeUrl: "https://app.test/u/token",
  };

  it("greets the couple by first names", () => {
    expect(greetingName("Amy & Ben Smith")).toBe("Amy & Ben");
    expect(greetingName("Sophie and James")).toBe("Sophie & James");
    expect(greetingName("Priya")).toBe("Priya");
    expect(greetingName(null)).toBe("there");
  });

  it("has the tracked review link, an unsubscribe link and no emojis", () => {
    const e = reviewRequestEmail({ ...opts, reminder: false });
    expect(e.subject).toBe("Thank you from Dave's Discos");
    expect(e.text).toContain("Hi Amy & Ben,");
    expect(e.text).toContain("Hampton Manor");
    expect(e.text).toContain("https://app.test/rv/abc123");
    expect(e.text).toContain("https://app.test/u/token");
    expect(e.html).toContain('href="https://app.test/rv/abc123"');
    expect(e.html).toContain("Leave a review");
    expect(e.html).toContain('href="https://app.test/u/token"');
    expect(e.text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("the reminder is different and promises no more emails", () => {
    const e = reviewRequestEmail({ ...opts, reminder: true });
    expect(e.subject).toBe("Quick reminder from Dave's Discos");
    expect(e.text).toContain("I won't email about this again");
    expect(e.text).toContain("https://app.test/u/token");
  });

  it("escapes anything odd in the business name", () => {
    const e = reviewRequestEmail({ ...opts, client: { ...client, business_name: "<b>Evil</b>" } as Client, reminder: false });
    expect(e.html).not.toContain("<b>Evil</b>");
  });
});
