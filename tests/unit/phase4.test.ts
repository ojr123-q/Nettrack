/**
 * Phase 4: phone numbers, STOP words, Twilio webhook signatures, the text
 * wording, who can send texts, the settings form, and the content ideas.
 */
import { describe, expect, it } from "vitest";
import twilio from "twilio";
import { coupleLabel, displayPhone, isStopMessage, isWithheld, ukMobile, ukPhone } from "@/lib/phone";
import { twilioSignature, verifyTwilioSignature, xmlEscape } from "@/lib/sms/twilio";
import {
  followUpTextBody, missedCallTextBody, replyTextBody, smsBlockedReason,
} from "@/lib/sms/texts";
import { readClientForm } from "@/lib/client-form";
import { mockPlan, parsePlanText, seasonNote } from "@/lib/ai/content-ideas";
import { buildReport } from "@/lib/report-stats";
import { reportLines } from "@/lib/email/templates";
import { monthBounds, thisMonth } from "@/lib/schedule";
import type { Client } from "@/lib/types";

describe("UK mobile numbers", () => {
  it.each([
    ["07700 900123", "+447700900123"],
    ["07700900123", "+447700900123"],
    ["+44 7700 900123", "+447700900123"],
    ["+44 (0)7700 900123", "+447700900123"],
    ["447700900123", "+447700900123"],
    ["0044 7700 900123", "+447700900123"],
    ["(07700) 900-123", "+447700900123"],
  ])("%s -> %s", (input, out) => expect(ukMobile(input)).toBe(out));

  it.each([["0121 496 0000"], ["+1 415 555 0100"], ["0770090012"], [""], [null], ["not a number"], ["+44 20 7946 0000"]])(
    "%s is not a UK mobile", (input) => expect(ukMobile(input)).toBeNull(),
  );

  it("any UK number (landlines too) for the settings form", () => {
    expect(ukPhone("0121 496 0000")).toBe("+441214960000");
    expect(ukPhone("07700 900123")).toBe("+447700900123");
    expect(ukPhone("+44 (0)20 7946 0000")).toBe("+442079460000");
    expect(ukPhone("+1 415 555 0100")).toBeNull();
    expect(ukPhone("123")).toBeNull();
  });

  it("shows numbers the UK way", () => {
    expect(displayPhone("+447700900123")).toBe("07700 900123");
    expect(displayPhone(null)).toBe("");
  });

  it("spots withheld numbers", () => {
    for (const w of ["anonymous", "Unknown", "", null, "+266696687", "restricted"]) expect(isWithheld(w)).toBe(true);
    expect(isWithheld("+447700900123")).toBe(false);
  });
});

describe("naming an enquiry on screen", () => {
  it("uses the couple's name, else the caller's number", () => {
    expect(coupleLabel({ couple_name: "Sophie & Tom", phone: "+447700900301" })).toBe("Sophie & Tom");
    expect(coupleLabel({ couple_name: null, phone: "+447700900303" })).toBe("Caller 07700 900303");
    expect(coupleLabel({ couple_name: "  ", phone: null })).toBe("Unknown couple");
  });
});

describe("STOP replies", () => {
  it.each(["STOP", "stop", "Stop.", " stop ", "UNSUBSCRIBE", "Stop please", "opt out", "END"])("%s means stop", (t) =>
    expect(isStopMessage(t)).toBe(true));
  it.each(["Don't stop the music!", "stop by on Tuesday?", "Can we book? Stop me if too late", "Hi"])("%s is a normal message", (t) =>
    expect(isStopMessage(t)).toBe(false));
});

describe("Twilio webhook signatures", () => {
  const token = "test_auth_token_123";
  const url = "https://nettrack.example/api/twilio/sms";
  const params = { From: "+447700900123", To: "+447700900999", Body: "Hi, is 12 June free?", MessageSid: "SM123" };

  it("matches Twilio's own library exactly", () => {
    const ours = twilioSignature(token, url, params);
    expect(twilio.validateRequest(token, ours, url, params)).toBe(true);
  });
  it("accepts a genuine request", () => {
    expect(verifyTwilioSignature(token, url, params, twilioSignature(token, url, params))).toBe(true);
  });
  it("rejects a changed message, wrong address, wrong token or missing signature", () => {
    const sig = twilioSignature(token, url, params);
    expect(verifyTwilioSignature(token, url, { ...params, Body: "changed" }, sig)).toBe(false);
    expect(verifyTwilioSignature(token, "https://evil.example/api/twilio/sms", params, sig)).toBe(false);
    expect(verifyTwilioSignature("other_token", url, params, sig)).toBe(false);
    expect(verifyTwilioSignature(token, url, params, null)).toBe(false);
    expect(verifyTwilioSignature("", url, params, sig)).toBe(false);
  });
  it("escapes text in call replies", () => {
    expect(xmlEscape(`Dave's <Discos> & "Co"`)).toBe("Dave&apos;s &lt;Discos&gt; &amp; &quot;Co&quot;");
  });
});

const client = {
  business_name: "Dave's Discos", sign_off_name: "Dave", missed_call_text: null,
  plan: "pro", sms_enabled: true, twilio_number: "+447700900999", automations_paused: false,
} as unknown as Client;

describe("text wording", () => {
  it("first reply text greets them and points at the email", () => {
    const t = replyTextBody(client, { couple_name: "Jess Smith & Marcus Brown" });
    expect(t).toContain("Hi Jess & Marcus");
    expect(t).toContain("Dave from Dave's Discos");
    expect(t).toContain("emailed");
    expect(t.length).toBeLessThan(320);
  });
  it("follow-up text has the wedding date and an opt-out", () => {
    const t = followUpTextBody(client, { couple_name: "Amy & Leo", wedding_date: "2027-06-12" });
    expect(t).toContain("12 June 2027");
    expect(t).toContain("Reply STOP to opt out");
    expect(t.length).toBeLessThan(320);
  });
  it("missed-call text asks if it's about a wedding, or uses their own words", () => {
    expect(missedCallTextBody(client)).toMatch(/Sorry I missed your call! Are you enquiring about a wedding\?/);
    expect(missedCallTextBody({ ...client, missed_call_text: "  Sorry! Text me your date.  " })).toBe("Sorry! Text me your date.");
  });
});

describe("who can send texts", () => {
  it("only Pro businesses with texts on, a number, and not paused", () => {
    expect(smsBlockedReason(client)).toBeNull();
    expect(smsBlockedReason({ ...client, plan: "starter" })).toMatch(/Pro/);
    expect(smsBlockedReason({ ...client, sms_enabled: false })).toMatch(/switched off/);
    expect(smsBlockedReason({ ...client, twilio_number: null })).toMatch(/number/);
    expect(smsBlockedReason({ ...client, automations_paused: true })).toMatch(/paused/);
  });
});

describe("settings form: texts section", () => {
  const base = () => {
    const f = new FormData();
    f.set("business_name", "Dave's Discos");
    f.set("business_type", "dj");
    f.set("sign_off_name", "Dave");
    f.set("contact_email", "dave@test.example");
    f.set("tone_examples", "Hi! Thanks for getting in touch.");
    return f;
  };
  it("tidies the numbers", () => {
    const f = base();
    f.set("plan", "pro");
    f.set("sms_enabled", "on");
    f.set("twilio_number", "07700 900999");
    f.set("forward_to_phone", "0121 496 0000");
    const { data, errors } = readClientForm(f);
    expect(errors).toEqual([]);
    expect(data).toMatchObject({ plan: "pro", sms_enabled: true, twilio_number: "+447700900999", forward_to_phone: "+441214960000" });
  });
  it("explains bad numbers", () => {
    const f = base();
    f.set("twilio_number", "12345");
    f.set("forward_to_phone", "+1 415 555 0100");
    const { errors } = readClientForm(f);
    expect(errors.join(" ")).toMatch(/text number must be a UK/);
    expect(errors.join(" ")).toMatch(/Ring this phone first/);
  });
  it("won't switch texts on without a number, or forward a number to itself", () => {
    const f = base();
    f.set("sms_enabled", "on");
    f.set("twilio_number", "");
    expect(readClientForm(f).errors.join(" ")).toMatch(/add the business's text number/);
    const g = base();
    g.set("twilio_number", "07700 900999");
    g.set("forward_to_phone", "07700900999");
    expect(readClientForm(g).errors.join(" ")).toMatch(/round in circles/);
  });
  it("never wipes text settings that weren't on the form", () => {
    const { data } = readClientForm(base());
    expect(data).not.toHaveProperty("sms_enabled");
    expect(data).not.toHaveProperty("twilio_number");
    expect(data).not.toHaveProperty("missed_call_text");
    expect(data).not.toHaveProperty("plan");
  });
  it("limits the missed-call text length", () => {
    const f = base();
    f.set("missed_call_text", "x".repeat(321));
    expect(readClientForm(f).errors.join(" ")).toMatch(/too long/);
  });
});

describe("content ideas", () => {
  const good = {
    theme: "Show off spring weddings",
    ideas: [
      { title: "Set-up timelapse", format: "Reel / TikTok", hook: "Watch this…", shots: ["Empty room", " ", "Finished"], caption: "Here we go!", hashtags: ["WeddingDJ", "#Brum Weddings"], best_day: "Sunday evening" },
      { title: "", format: "Story", hook: "x", shots: [], caption: "empty title is dropped", hashtags: [], best_day: "Monday" },
    ],
  };
  it("reads the AI's answer, tidying hashtags and dropping blanks", () => {
    const plan = parsePlanText(JSON.stringify(good));
    expect(plan.ideas).toHaveLength(1);
    expect(plan.ideas[0].hashtags).toEqual(["#WeddingDJ", "#BrumWeddings"]);
    expect(plan.ideas[0].shots).toEqual(["Empty room", "Finished"]);
  });
  it("rejects answers it can't use", () => {
    expect(() => parsePlanText("not json")).toThrow(/valid JSON/);
    expect(() => parsePlanText(JSON.stringify({ theme: "x" }))).toThrow(/expected shape/);
    expect(() => parsePlanText(JSON.stringify({ theme: "x", ideas: [] }))).toThrow(/usable ideas/);
  });
  it("has a seasonal note for every month", () => {
    for (let m = 1; m <= 12; m++) expect(seasonNote(m).length).toBeGreaterThan(10);
  });
  it("mock ideas (AI_MOCK) are complete and use the business's own name", () => {
    const plan = mockPlan({ ...client, business_type: "dj", area_covered: "Birmingham", packages: [], tone_examples: [] } as unknown as Client, thisMonth());
    expect(plan.ideas).toHaveLength(5);
    for (const i of plan.ideas) {
      expect(i.caption).toContain("Dave");
      expect(i.hashtags.every((h) => h.startsWith("#"))).toBe(true);
    }
  });
});

describe("monthly report: missed calls and texts", () => {
  const month = { year: 2026, month: 11 };
  const input = {
    month, enquiries: [], bookings: [], followUpsSent: 0, couplesReplied: 0, reviews: [], baselineReplyHours: null,
  };
  it("adds the lines only when there's something to show", () => {
    const none = reportLines(buildReport(input, monthBounds(month)));
    expect(none.map((l) => l.label)).not.toContain("Missed calls caught");
    const some = reportLines(buildReport({ ...input, missedCalls: 4, missedCallsTextedBack: 3, textsSent: 9 }, monthBounds(month)));
    const missed = some.find((l) => l.label === "Missed calls caught");
    expect(missed?.value).toBe("4");
    expect(missed?.note).toContain("3 texted back");
    expect(some.find((l) => l.label === "Texts sent")?.value).toBe("9");
  });
});
