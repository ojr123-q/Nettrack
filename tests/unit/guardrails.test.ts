import { describe, expect, it } from "vitest";
import { allowedAmounts, checkDraft, hasHardFlag, poundAmounts, wordCount, type CheckableClient } from "@/lib/ai/guardrails";

const client: CheckableClient = {
  packages: [
    { name: "Silver", price_from: 695, includes: "5 hours" },
    { name: "Gold", price_from: 895, includes: "7 hours, uplighting" },
  ],
  deposit_info: "£150 deposit to secure the date",
  booking_process: null,
  faqs: [{ q: "Extra hours?", a: "£75 per extra hour" }],
  share_prices: true,
  tone_examples: ["Hi both! Thanks so much for getting in touch. Dave"],
};

const good = `Hi Amy and Ben,

Thank you so much for getting in touch, and congratulations! A June wedding at Hampton Manor sounds wonderful, and I love that you want the dance floor full from the first song.

Our packages start from £695, and Gold (from £895) adds uplighting. I'll check the diary and confirm the date personally.

Would you like a quick call this week? Just reply with a time that suits.

Best wishes,
Dave`;

describe("the safety checker", () => {
  it("passes a good reply", () => {
    expect(checkDraft(good, client)).toEqual([]);
  });

  it("reads £ amounts in different formats", () => {
    expect(poundAmounts("£1,250 or £95.50 or £2k or £ 300")).toEqual([1250, 95.5, 2000, 300]);
  });

  it("collects every price the supplier has written down", () => {
    expect([...allowedAmounts(client)].sort((a, b) => a - b)).toEqual([75, 150, 695, 895]);
  });

  it("catches an invented price", () => {
    expect(checkDraft("Hi! Our packages start from £550. Dave", client)).toContain("unknown_price");
  });

  it("allows prices from the deposit and FAQ text", () => {
    expect(checkDraft("Hi! A £150 deposit secures it, extra hours are £75. Dave", client)).toEqual([]);
  });

  it("blocks any price when the supplier doesn't share prices", () => {
    expect(checkDraft("Packages start from £695. Dave", { ...client, share_prices: false })).toContain("price_not_allowed");
  });

  it("catches made-up discounts", () => {
    expect(checkDraft("I can offer you a 10% discount if you book this week. Dave", client)).toContain("mentions_discount");
  });

  it("catches claims that the date is free", () => {
    expect(checkDraft("Good news, your date is still available! Dave", client)).toContain("claims_availability");
    expect(checkDraft("Good news, we're free on your date. Dave", client)).toContain("claims_availability");
    expect(checkDraft("I'll check the diary and confirm availability. Dave", client)).toEqual([]);
  });

  it("catches replies over 150 words", () => {
    const long = Array.from({ length: 160 }, () => "word").join(" ");
    expect(wordCount(long)).toBe(160);
    expect(checkDraft(long, client)).toContain("too_long");
  });

  it("catches unfinished template text", () => {
    expect(checkDraft("Hi [Name], thanks! Dave", client)).toContain("placeholder");
    expect(checkDraft("Hi {{couple}}, thanks! Dave", client)).toContain("placeholder");
  });

  it("flags emojis only when the supplier never uses them", () => {
    expect(checkDraft("Hi both! Congrats 🎉 Dave", client)).toContain("emoji");
    expect(checkDraft("Hi both! Congrats 🎉 Dave", { ...client, tone_examples: ["Hiya 😊"] })).not.toContain("emoji");
  });

  it("flags American spelling", () => {
    expect(checkDraft("What's your favorite color theme? Dave", client)).toContain("american_spelling");
  });

  it("treats emoji/spelling as soft and price/availability as hard", () => {
    expect(hasHardFlag(["emoji", "american_spelling"])).toBe(false);
    expect(hasHardFlag(["unknown_price"])).toBe(true);
  });

  it("flags an empty draft", () => {
    expect(checkDraft("   ", client)).toEqual(["empty"]);
  });
});
