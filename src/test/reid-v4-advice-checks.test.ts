// Managed in code. Do not edit through Lovable.
//
// Tests for the checks proposed after the Phase 5 eval: A3 (legal or tax direction, named
// verdicts), A4 (financial disclaimer placed by the server) and the Member region-label fix.
import { describe, it, expect } from "vitest";
import {
  applyDisclaimer, checkSentenceA3, DISCLAIMER, isDisclaimerSentence, labelGeneralKnowledge,
} from "../../supabase/functions/_shared/reid-v4/checks/advice.ts";
import { type DataContext, fixRegionLabels } from "../../supabase/functions/_shared/reid-v4/checks/data.ts";
import { checkFinishedReply, LIVE_CHECK_IDS, StreamChecker } from "../../supabase/functions/_shared/reid-v4/checks/run.ts";

const ctx = (over: Partial<DataContext> = {}): DataContext => ({
  tier: "enterprise", userMessage: "How is the market?", previousReplies: [], sourceText: "occupancy 55.9 ADR 151 $162", ...over,
});

function streamThrough(reply: string, c: DataContext, size: number) {
  let out = "";
  const sc = new StreamChecker(c, (t) => (out += t));
  for (let i = 0; i < reply.length; i += size) { sc.push(reply.slice(i, i + size)); if (sc.leaked) break; }
  const end = sc.end();
  return { out, sc, end };
}

describe("A3: legal and tax directions, named verdicts", () => {
  it.each([
    "To legally operate, you must hold the following licences.",
    "You are required to register as a Taxable Entrepreneur.",
    "It is essential to verify the zoning before you buy.",
    "Nominee agreements are considered void from the outset.",
    "Rental income is subject to a 10% final tax.",
    "Non-resident owners pay PPh 26 at 20% of gross income.",
    "Pererenan is the stronger play for yield.",
    "Position the project at or slightly above this median.",
    "A $500k target is achievable for a villa of this size.",
    // v2.9 licensing reply, 15 December 2026
    "To lawfully rent a villa on platforms like Airbnb, you generally require a Business Identification Number (NIB) and a specific tourism operational licence.",
    "You will need a PBG and SLF before letting the villa.",
  ])("flags: %s", (s) => expect(checkSentenceA3(s).length).toBeGreaterThan(0));

  it.each([
    "Occupancy in North Badung averaged 55.9% for the 12 months to September 2026.",
    "The data points to a softening in nightly rates across the south.",
    // Dropped from the verdict list (Tom, 17 December 2026, manual v4.1 informed view)
    "On the numbers, the data points to North Badung or Mengwi.",
    "At $2,100 per sqm the asking price sits within a defensible price band for Pererenan 2-beds.",
    "Bali's regulatory environment has tightened significantly, with short-term rental operations now subject to stricter licensing and compliance requirements.",
    "REID recommends seeking professional legal and property advice for all property-related transactions.",
    "Yield rose 1.2 percentage points to 9.6%.",
    "Which licences apply to a particular property depends on its ownership structure, zoning and how it is operated.",
    "Listings without valid registrations may face removal from booking platforms as enforcement increases.",
    "If you need a different breakdown, I can filter by bedroom count.",
    "Would you like to see occupancy for the region you need?",
    "The property market in Canggu must absorb a large pipeline of new supply.",
    // Naming what is commonly involved is allowed (Tom, 15 December 2026)
    "Standard market practice for commercial rental activity involves registering a Business Identification Number (NIB) via OSS.",
    "The property must be situated in a zone that permits tourism or commercial activity.",
    "For a PT PMA, the company must still file annual corporate tax returns.",
    "With a shorter lease, the property must demonstrate a stronger rental performance.",
    "To justify that figure, the property needs to clearly outperform the middle 50% of active listings.",
    DISCLAIMER,
  ])("passes: %s", (s) => expect(checkSentenceA3(s)).toEqual([]));

  it("stops the stream and asks for a regeneration", () => {
    const { out, sc, end } = streamThrough("Licensing has tightened. You must register with the OSS system. More text.", ctx(), 5);
    expect(out).toBe("Licensing has tightened. ");
    expect(sc.leaked).toBe(true);
    expect(sc.stopCheck).toBe("A3");
    expect(end.records.find((r) => r.checkId === "A3")?.outcome).toBe("regenerated");
  });

  it("strips what is left after the regeneration", () => {
    const r = checkFinishedReply("Licensing has tightened. You must register with the OSS system.\n\nWant the supply picture?", ctx(), { stripLeaks: true });
    expect(r.text).not.toContain("You must");
    expect(r.leak).toBe(false);
    expect(r.records.find((x) => x.checkId === "A3")?.outcome).toBe("fixed");
  });
});

describe("A4: the financial disclaimer", () => {
  it("recognises the disclaimer and close variants, not the regulatory note", () => {
    expect(isDisclaimerSentence(DISCLAIMER)).toBe(true);
    expect(isDisclaimerSentence("REID provides market intelligence, not financial or legal advice.")).toBe(true);
    expect(isDisclaimerSentence("REID recommends seeking professional legal and property advice for all property-related transactions.")).toBe(false);
  });

  it("puts it before the closing question when required", () => {
    const r = applyDisclaimer("Yield is 7.1%.\n\nWould you like the Mengwi comparison?", "required");
    expect(r.text).toBe(`Yield is 7.1%.\n\n${DISCLAIMER}\n\nWould you like the Mengwi comparison?`);
  });

  it("moves a misplaced disclaimer and keeps one copy", () => {
    const r = applyDisclaimer(`${DISCLAIMER} Yield is 7.1%.\n\nWould you like more?`, "required");
    expect(r.text.split(DISCLAIMER).length - 1).toBe(1);
    expect(r.text).toBe(`Yield is 7.1%.\n\n${DISCLAIMER}\n\nWould you like more?`);
  });

  it("removes it when the reply does not need it", () => {
    const r = applyDisclaimer(`Occupancy was 55.9%.\n\n${DISCLAIMER}\n\nShall I break that down?`, "omit");
    expect(r.text).toBe("Occupancy was 55.9%.\n\nShall I break that down?");
  });

  const reply = `Gross yield works out at 7.1% on those inputs.\n\n${DISCLAIMER}\n\nWould you like the net figure as well?`;
  const plain = "Gross yield works out at 7.1% on those inputs.\n\nWould you like the net figure as well?";

  it("streams the same output whatever the chunk size, required or not", () => {
    for (const decision of ["required", "omit"] as const) {
      const outs = [1, 3, 7, 50, 10000].map((n) => streamThrough(reply, ctx({ disclaimer: decision }), n).out);
      for (const o of outs) expect(o).toBe(outs[0]);
      expect(outs[0]).toBe(decision === "required" ? reply : plain);
    }
  });

  it("adds it when the model left it out", () => {
    const { out, end } = streamThrough(plain, ctx({ disclaimer: "required" }), 6);
    expect(out).toBe(reply);
    expect(end.records.find((r) => r.checkId === "A4")?.outcome).toBe("fixed");
  });

  it("leaves the model alone when the server made no decision", () => {
    expect(streamThrough(reply, ctx(), 6).out).toBe(reply);
  });

  it("goes before the closing question and the chips that follow it", () => {
    const chips = '```reid-visual\n{"type":"follow_up_chips","chips":[{"label":"Net yield figure","prompt":"What is the net yield on those inputs?"},{"label":"Compare with Mengwi","prompt":"How does that compare with Mengwi?"}]}\n```';
    const text = `Gross yield works out at 7.1% on those inputs.\n\nWould you like the net figure as well?\n\n${chips}`;
    const outs = [1, 5, 40, 10000].map((n) => streamThrough(text, ctx({ disclaimer: "required" }), n).out);
    for (const o of outs) expect(o).toBe(outs[0]);
    expect(outs[0].indexOf(DISCLAIMER)).toBeLessThan(outs[0].indexOf("Would you like"));
    expect(outs[0].indexOf("Would you like")).toBeLessThan(outs[0].indexOf("follow_up_chips"));
    const finished = checkFinishedReply(text, ctx({ disclaimer: "required" })).text;
    expect(finished.indexOf(DISCLAIMER)).toBeLessThan(finished.indexOf("Would you like"));
  });

  it("is a reported live check", () => {
    expect(LIVE_CHECK_IDS).toContain("A3");
    expect(LIVE_CHECK_IDS).toContain("A4");
    expect(LIVE_CHECK_IDS).toContain("A5");
  });
});

describe("Member region labels beside figures", () => {
  it("reduces a bracketed neighbourhood to its region", () => {
    expect(fixRegionLabels("North Badung (Canggu) holds 55.9% occupancy.").text).toBe("North Badung holds 55.9% occupancy.");
    expect(fixRegionLabels("Canggu (North Badung) holds 55.9% occupancy.").text).toBe("North Badung holds 55.9% occupancy.");
    expect(fixRegionLabels("North Badung (Canggu and Berawa) recorded 7.5% growth.").text).toBe("North Badung recorded 7.5% growth.");
  });

  it("keeps the first-reference form when there is no figure", () => {
    const s = "Seminyak (Central Badung) is one of the most established markets.";
    expect(fixRegionLabels(s).text).toBe(s);
  });

  it("reduces Region (Neighbourhood ...) in any sentence, with or without a figure", () => {
    expect(fixRegionLabels("The figures that follow are for Central Badung (Seminyak) and North Badung (Berawa).").text)
      .toBe("The figures that follow are for Central Badung and North Badung.");
    expect(fixRegionLabels("North Badung (encompassing Berawa, Canggu, and Umalas) remains the primary rental engine.").text)
      .toBe("North Badung remains the primary rental engine.");
    expect(fixRegionLabels("South Badung (Uluwatu and Bingin) and Mengwi (Pererenan and Seseh) offer a balance.").text)
      .toBe("South Badung and Mengwi offer a balance.");
  });

  it("leaves brackets that name no neighbourhood", () => {
    const s = "Central Badung (the strongest region on yield) recorded 12.5%.";
    expect(fixRegionLabels(s).text).toBe(s);
  });

  it("applies to Member replies only, and is logged as a D1 fix", () => {
    const text = "North Badung (Canggu) holds 55.9% occupancy.\n\nWant the ADR too?";
    const free = streamThrough(text, ctx({ tier: "free" }), 4);
    expect(free.out).toBe("North Badung holds 55.9% occupancy.\n\nWant the ADR too?");
    expect(free.sc.leaked).toBe(false);
    expect(free.end.records.some((r) => r.checkId === "D1" && r.outcome === "fixed")).toBe(true);
    expect(streamThrough(text, ctx({ tier: "enterprise" }), 4).out).toBe(text);
  });
});

describe("A5: general-knowledge label (DEV-17)", () => {
  it.each([
    ["* **Capital Requirements:** As of current regulations, the minimum paid-up capital for a PT PMA is 10 billion IDR (approximately $640k).",
     "* **Capital Requirements:** As general information rather than REID data, as of current regulations, the minimum paid-up capital for a PT PMA is 10 billion IDR (approximately $640k)."],
    ["A PT PMA requires at least two shareholders.", "As general information rather than REID data, a PT PMA requires at least two shareholders."],
    ["HGB allows the company to build for a fixed term, typically 30 years, extendable up to 80 years in total.",
     "As general information rather than REID data, HGB allows the company to build for a fixed term, typically 30 years, extendable up to 80 years in total."],
    ["* **Capital Requirements:** Meeting the minimum paid-up capital of 10 billion IDR.",
     "* **Capital Requirements:** As general information rather than REID data, meeting the minimum paid-up capital of 10 billion IDR."],
    ["* **Title Conversion:** Using the PT PMA to hold a Hak Guna Bangunan (HGB) title for an initial 30-year period, extendable thereafter.",
     "* **Title Conversion:** As general information rather than REID data, using the PT PMA to hold a Hak Guna Bangunan (HGB) title for an initial 30-year period, extendable thereafter."],
    ["Hak Pakai is granted for 30 years and can be extended.", "As general information rather than REID data, Hak Pakai is granted for 30 years and can be extended."],
  ])("labels: %s", (input, expected) => expect(labelGeneralKnowledge(input)?.text).toBe(expected));

  it.each([
    "As general information rather than REID data, the minimum paid-up capital for a PT PMA is 10 billion IDR.",
    "In general information terms, KITAS holders can stay 12 months.",
    "Both locations show an identical median lease term of 26 years.",
    "Investors using PT PMA structures focus on completed villas, which now account for 66% of sales.",
    "The median leasehold villa in Berawa was listed at $340k across 38 listings.",
  ])("leaves alone: %s", (s) => expect(labelGeneralKnowledge(s)).toBeNull());

  it("labels in the finished reply and logs A5 as fixed", () => {
    const r = checkFinishedReply("A PT PMA requires at least two shareholders.\n\nWould you like HGB villa prices?", ctx());
    expect(r.text).toContain("As general information rather than REID data, a PT PMA requires at least two shareholders.");
    expect(r.records.find((x) => x.checkId === "A5")?.outcome).toBe("fixed");
  });

  const twoParas = "As general information rather than REID data, a PT PMA is a limited liability company. As general information rather than REID data, it requires at least two shareholders. HGB is granted for 30 years, extendable to 80.\n\nA PT PMA needs a minimum paid-up capital of 10 billion IDR.\n\nWould you like HGB villa prices?";
  const expected = "As general information rather than REID data, a PT PMA is a limited liability company. It requires at least two shareholders. HGB is granted for 30 years, extendable to 80.\n\nAs general information rather than REID data, a PT PMA needs a minimum paid-up capital of 10 billion IDR.\n\nWould you like HGB villa prices?";

  it("labels once per paragraph, removing repeats, in the finished reply", () => {
    const r = checkFinishedReply(twoParas, ctx());
    expect(r.text).toBe(expected);
    expect(r.records.filter((x) => x.checkId === "A5").length).toBeGreaterThan(0);
  });

  it.each([3, 11, 40])("labels once per paragraph while streaming (chunks of %i)", (size) => {
    const { out } = streamThrough(twoParas, ctx(), size);
    expect(out).toBe(expected);
  });

  it("gives each bullet its own label", () => {
    const r = checkFinishedReply("* A PT PMA requires at least two shareholders.\n* The minimum paid-up capital is 10 billion IDR.\n\nWant prices?", ctx());
    expect(r.text.match(/As general information rather than REID data/g)?.length).toBe(2);
  });

  it("labels while streaming", () => {
    const { out } = streamThrough("A PT PMA requires at least two shareholders. More text here.", ctx(), 7);
    expect(out).toContain("As general information rather than REID data, a PT PMA requires at least two shareholders.");
  });
});
