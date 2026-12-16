import { describe, expect, it } from "vitest";
import {
  followUpTime, fromLondon, isClosingStep, isWithinSendingHours, londonParts, nextSendingTime, startOfLondonDay,
} from "@/lib/schedule";

describe("UK time handling", () => {
  it("knows London is UTC+1 in summer (BST) and UTC+0 in winter", () => {
    expect(fromLondon(2027, 7, 1, 9).toISOString()).toBe("2027-07-01T08:00:00.000Z");
    expect(fromLondon(2027, 1, 15, 9).toISOString()).toBe("2027-01-15T09:00:00.000Z");
  });

  it("only sends follow-ups between 8am and 8pm UK time", () => {
    expect(isWithinSendingHours(new Date("2027-01-15T07:59:00Z"))).toBe(false); // 07:59 GMT
    expect(isWithinSendingHours(new Date("2027-01-15T08:00:00Z"))).toBe(true);
    expect(isWithinSendingHours(new Date("2027-01-15T19:59:00Z"))).toBe(true);
    expect(isWithinSendingHours(new Date("2027-01-15T20:00:00Z"))).toBe(false);
    // Summer: 07:30 UTC is 08:30 BST, so it's fine to send
    expect(isWithinSendingHours(new Date("2027-07-01T07:30:00Z"))).toBe(true);
  });

  it("moves a late-night send to 8am the next morning", () => {
    const t = nextSendingTime(new Date("2027-01-15T22:30:00Z"));
    expect(t.toISOString()).toBe("2027-01-16T08:00:00.000Z");
  });

  it("moves an early-morning send to 8am the same day", () => {
    const t = nextSendingTime(new Date("2027-07-01T04:00:00Z")); // 05:00 BST
    expect(t.toISOString()).toBe("2027-07-01T07:00:00.000Z"); // 08:00 BST
  });

  it("leaves a daytime send alone", () => {
    const d = new Date("2027-01-15T12:00:00Z");
    expect(nextSendingTime(d)).toEqual(d);
  });

  it("works across the clocks going forward (last Sunday of March)", () => {
    const t = nextSendingTime(new Date("2027-03-27T21:00:00Z")); // Sat 9pm GMT
    expect(londonParts(t)).toMatchObject({ day: 28, hour: 8, minute: 0 }); // Sun 08:00 BST
  });

  it("finds midnight UK time", () => {
    expect(startOfLondonDay(new Date("2027-07-01T15:00:00Z")).toISOString()).toBe("2027-06-30T23:00:00.000Z");
  });
});

describe("follow-up timings", () => {
  const firstReply = new Date("2027-01-15T10:00:00Z"); // Friday 10am
  const days = [2, 5, 10, 21];

  it("schedules follow-ups on days 2, 5, 10 and 21 after the first reply", () => {
    const dates = [1, 2, 3, 4].map((s) => followUpTime(firstReply, days, s)!.toISOString().slice(0, 10));
    expect(dates).toEqual(["2027-01-17", "2027-01-20", "2027-01-25", "2027-02-05"]);
  });

  it("stops after the last one", () => {
    expect(followUpTime(firstReply, days, 5)).toBeNull();
  });

  it("knows the last step is the closing message", () => {
    expect(isClosingStep(days, 4)).toBe(true);
    expect(isClosingStep(days, 3)).toBe(false);
  });

  it("respects a client's own timings, in any order", () => {
    expect(followUpTime(firstReply, [7, 3], 1)!.toISOString().slice(0, 10)).toBe("2027-01-18");
  });

  it("pushes a follow-up out of quiet hours if the first reply was late at night", () => {
    const late = new Date("2027-01-15T22:00:00Z");
    const t = followUpTime(late, days, 1)!;
    expect(isWithinSendingHours(t)).toBe(true);
    expect(londonParts(t).day).toBe(18);
  });
});
