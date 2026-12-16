import { describe, expect, it } from "vitest";
import { approvalToken, unsubscribeToken, verifyToken } from "@/lib/tokens";
import { parseFaqs, parseFollowupDays, parsePackages, parseToneExamples, slugify } from "@/lib/client-form";
import { formatDuration, summarise } from "@/lib/stats";
import { EnquiryInput } from "@/lib/enquiry-input";
import { escapeHtml, stripQuotedReply, textToHtml } from "@/lib/email/templates";

const SECRET = "x".repeat(40);

describe("signed links", () => {
  it("accepts a genuine approval link and rejects a tampered one", () => {
    const t = approvalToken("msg-1", SECRET);
    expect(verifyToken(t, SECRET)).toMatchObject({ t: "approve", m: "msg-1" });
    const [data, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ t: "approve", m: "msg-2", exp: Date.now() + 1e9 })).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`, SECRET)).toBeNull();
    expect(verifyToken(`${data}.${sig}`, "y".repeat(40))).toBeNull();
  });

  it("expires approval links after 72 hours", () => {
    const t = approvalToken("msg-1", SECRET, Date.now());
    expect(verifyToken(t, SECRET, Date.now() + 73 * 3600 * 1000)).toBeNull();
  });

  it("unsubscribe links never expire and are lower-cased", () => {
    const t = unsubscribeToken("c1", "Amy@Example.com", SECRET);
    expect(verifyToken(t, SECRET, Date.now() + 10 * 365 * 24 * 3600 * 1000)).toEqual({ t: "unsub", c: "c1", e: "amy@example.com" });
  });
});

describe("onboarding form parsing", () => {
  it("reads packages written as Name | price | includes", () => {
    expect(parsePackages("Silver | £695 | 5 hours\nGold | 1,095 | 7 hours | lighting\nBespoke | POA | ask")).toEqual([
      { name: "Silver", price_from: 695, includes: "5 hours" },
      { name: "Gold", price_from: 1095, includes: "7 hours | lighting" },
      { name: "Bespoke", price_from: null, includes: "ask" },
    ]);
  });
  it("reads FAQs", () => {
    expect(parseFaqs("Q: Do you travel?\nA: Yes, 60 miles.\n\nQ: Insurance?\nA: Yes, £5m PLI.")).toEqual([
      { q: "Do you travel?", a: "Yes, 60 miles." },
      { q: "Insurance?", a: "Yes, £5m PLI." },
    ]);
  });
  it("splits past replies on ---", () => {
    expect(parseToneExamples("Hi there!\n---\nHello both\n  ---  \n")).toEqual(["Hi there!", "Hello both"]);
  });
  it("cleans up follow-up days and falls back to the defaults", () => {
    expect(parseFollowupDays("5, 2, 2, 10")).toEqual([2, 5, 10]);
    expect(parseFollowupDays("rubbish")).toEqual([2, 5, 10, 21]);
  });
  it("makes safe slugs", () => {
    expect(slugify("Dave's Discos & Lights!")).toBe("daves-discos-and-lights");
  });
});

describe("stats", () => {
  it("works out reply time, reply rate and booked value", () => {
    const s = summarise([
      { client_id: "a", received_at: "2027-01-01T10:00:00Z", first_reply_at: "2027-01-01T10:02:00Z", status: "booked", value_pence: 89500 },
      { client_id: "a", received_at: "2027-01-02T10:00:00Z", first_reply_at: "2027-01-02T10:04:00Z", status: "replied", value_pence: null },
      { client_id: "a", received_at: "2027-01-03T10:00:00Z", first_reply_at: null, status: "new", value_pence: 50000 },
    ]);
    expect(s).toEqual({ enquiries: 3, replied: 2, replyRate: 2 / 3, avgReplyMinutes: 3, bookings: 1, bookedValuePence: 89500 });
    expect(formatDuration(3)).toBe("3 min");
    expect(formatDuration(600)).toBe("10.0 hrs");
  });
});

describe("enquiry form checks", () => {
  it("accepts a normal enquiry and tidies it up", () => {
    const r = EnquiryInput.parse({ couple_name: " Amy & Ben ", email: "AMY@Example.com", wedding_date: "2027-06-12", guest_count: "120", venue: "" });
    expect(r).toMatchObject({ couple_name: "Amy & Ben", email: "amy@example.com", guest_count: 120, venue: null });
  });
  it("rejects a missing email with a friendly message", () => {
    const r = EnquiryInput.safeParse({ couple_name: "Amy", email: "nope" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("Please enter a valid email address.");
  });
});

describe("email helpers", () => {
  it("escapes HTML so a couple can't inject code into emails", () => {
    expect(textToHtml("<script>x</script>")).not.toContain("<script>");
    expect(escapeHtml(`"&<>`)).toBe("&quot;&amp;&lt;&gt;");
  });
  it("makes links clickable", () => {
    expect(textToHtml("Book here: https://cal.com/dave.")).toContain('href="https://cal.com/dave"');
  });
  it("cuts the quoted old email from a reply", () => {
    expect(stripQuotedReply("Yes please, Saturday works!\n\nOn Tue, 3 Jan, Dave wrote:\n> Hi Amy")).toBe("Yes please, Saturday works!");
  });
});
