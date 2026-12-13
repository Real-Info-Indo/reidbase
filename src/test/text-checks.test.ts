import { describe, it, expect } from "vitest";
import rules from "../../rules/response-rules.json";
import { TEXT_CHECKS, runTextChecks, closingParagraph } from "../../checks/text-checks.ts";

const GOOD = `Berawa is holding up well on occupancy right now.

Occupancy in Berawa (North Badung) averaged 61% over the 12 months to September 2026, against a Bali-wide average of 52.4%. ADR was flat year-on-year at $151.

Would you like me to break this down by bedroom count?`;

const cases: Record<string, { pass: string[]; fail: string[] }> = {
  L1: { pass: [GOOD, "Prices rose 4% - a modest move."], fail: ["Occupancy held firm — at 61%."] },
  L2: { pass: [GOOD], fail: ["Great numbers in Canggu \u{1F3D6}\u{FE0F}"] },
  L3: { pass: [GOOD, "ADR rose 10% while occupancy was flat.", "Yield of 0.5 percentage points higher."], fail: ["ADR changed 0% year-on-year.", "Occupancy moved 0 percentage points."] },
  L4: {
    pass: [GOOD, "Occupancy rose 5 percentage points, from 50% to 55%.", "Occupancy rose to 55%.", "ADR fell 14%."],
    fail: ["Occupancy rose 5% over the year.", "Gross yield fell by 1.2% across the period."],
  },
  L5: {
    pass: [GOOD, "The REID data team can help with that."],
    fail: ["Visit https://realinfo.id for more.", "Email hello@realinfo.id", "WhatsApp us at wa.me/6282340658006", "Call +62 823 4065 8006"],
  },
  L6: {
    pass: [GOOD],
    fail: ["Based on the data, occupancy is up.", "It is worth noting that ADR fell.", "Interestingly, supply grew.", "Great question! Canggu is busy."],
  },
  L7: {
    pass: [GOOD, "We analyse the modelling and realise the behaviour.", "You may need to license the villa."],
    fail: ["We analyze the data.", "Financial modeling shows", "Owners realized gains", "You need a business license to operate."],
  },
  L8: {
    pass: [GOOD, "Freehold carries a 40% premium over leasehold.", "Set a budget of $300k."],
    fail: ["Uluwatu is a prime location for villas.", "This luxury villa segment", "An entry-level apartment"],
  },
  L9: {
    pass: [GOOD, "REID data shows a strong rental market.", "Lease length and price per sqm both matter."],
    fail: ["The reid_rentals table shows", "According to the RAG,", "Based on the intelligence report", "The SQL query returned", "price_per_sqm_usd is 2,100", "See rag-content.ts"],
  },
  A1: {
    pass: [GOOD, "ADR is $151.\n\nShall I compare this against Uluwatu on the same metrics.", `${GOOD}\n\nREID provides market intelligence, not financial advice.`],
    fail: ["ADR is $151 over the 12 months to September 2026.", ""],
  },
  A2: { pass: [GOOD], fail: ["ADR is $151.\n\nLet me know if you have any questions.", "Feel free to ask for more detail."] },
};

describe("text checks match the rules file", () => {
  it("every implemented check ID exists in rules/response-rules.json", () => {
    const ids = new Set(rules.checks.map((c: { id: string }) => c.id));
    for (const id of Object.keys(TEXT_CHECKS)) expect(ids.has(id)).toBe(true);
  });
});

for (const [id, { pass, fail }] of Object.entries(cases)) {
  describe(id, () => {
    for (const reply of pass) {
      it(`passes: ${JSON.stringify(reply.slice(0, 50))}`, () => {
        const r = TEXT_CHECKS[id](reply);
        expect(r.findings).toEqual([]);
        expect(r.pass).toBe(true);
      });
    }
    for (const reply of fail) {
      it(`fails: ${JSON.stringify(reply.slice(0, 50))}`, () => {
        const r = TEXT_CHECKS[id](reply);
        expect(r.pass).toBe(false);
        expect(r.findings.length).toBeGreaterThan(0);
      });
    }
  });
}

describe("helpers", () => {
  it("ignores chart JSON when checking prose", () => {
    const reply = 'ADR held firm.\n\n```chart\n{"type":"bar","data":[{"avg_adr":151}]}\n```\n\nWould you like the Uluwatu comparison?';
    const l9 = runTextChecks(reply).find((r) => r.id === "L9")!;
    expect(l9.pass).toBe(true);
  });
  it("closing paragraph skips the disclaimer", () => {
    expect(closingParagraph("Shall I run Uluwatu next?\n\nREID provides market intelligence, not financial advice.")).toBe("Shall I run Uluwatu next?");
  });
});
