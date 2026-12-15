// Live checks (brief Section 7): every A, C, D and L check with passing and failing sample replies,
// plus the sentence-buffered stream checker. Sample figures are made up for the tests; they test
// behaviour, not market data (brief Section 7, "Samples are not ground truth").
import { describe, it, expect } from "vitest";
import { applyProseFixes, fixL1, fixL2, fixL5, fixL7, splitSentences } from "../../supabase/functions/_shared/reid-v4/checks/fixes.ts";
import { type Block, checkComponents, extractBlocks } from "../../supabase/functions/_shared/reid-v4/checks/components.ts";
import {
  type DataContext, checkBlockD1, checkBlockD2, checkBlockD6, checkBlockD8, checkD3, checkD5, checkD7, checkSentenceD1, truncateRecords,
} from "../../supabase/functions/_shared/reid-v4/checks/data.ts";
import { checkFinishedReply, completeSentences, LIVE_CHECK_IDS, StreamChecker } from "../../supabase/functions/_shared/reid-v4/checks/run.ts";
import { toRows } from "../../supabase/functions/_shared/reid-v4/log.ts";

const rv = (o: unknown): Block => ({ lang: "reid-visual", raw: JSON.stringify(o), data: JSON.parse(JSON.stringify(o)) });
const chart = (o: unknown): Block => ({ lang: "chart", raw: JSON.stringify(o), data: JSON.parse(JSON.stringify(o)) });
const strip = (over: Record<string, unknown> = {}) => ({
  type: "metric_strip", geography: "Bali-wide", window: "12 months to September 2026",
  items: [
    { label: "Market ADR", value: 151, unit: "USD", change: -24, change_unit: "pct" },
    { label: "Occupancy", value: 52.4, unit: "pct", change: 2.8, change_unit: "pp" },
  ],
  ...over,
});
const line = (n: number) => chart({ type: "line", title: "Occupancy rose", xKey: "m", dataKeys: ["occupancy"],
  data: Array.from({ length: n }, (_, i) => ({ m: `M${i + 1}`, occupancy: 50 + i })) });
const ctx = (over: Partial<DataContext> = {}): DataContext => ({
  tier: "enterprise", userMessage: "How is the market?", previousReplies: [], sourceText: "occupancy 50 51 52 53 ADR 151 $162", ...over,
});

// ---------------- L: mechanical fixes ----------------
describe("L1 em dashes (fix)", () => {
  it("passes clean text unchanged", () => expect(fixL1("Occupancy held steady, and ADR fell.").changes).toEqual([]));
  it("replaces clause dashes, ranges and joined words", () => {
    const r = fixL1("Occupancy held — ADR fell. 2–3 bedrooms. data—and more");
    expect(r.text).toBe("Occupancy held, ADR fell. 2 to 3 bedrooms. data, and more");
    expect(r.changes.length).toBe(3);
  });
  it("leaves fenced blocks alone", () => expect(fixL1('```chart\n{"title":"a — b"}\n```').text).toContain("a — b"));
});
describe("L2 emojis (fix)", () => {
  it("passes plain text", () => expect(fixL2("Occupancy is up.").changes).toEqual([]));
  it("strips emojis and tidies spacing", () => expect(fixL2("Occupancy is up 📈 .").text).toBe("Occupancy is up."));
});
describe("L5 contact details (fix)", () => {
  it("passes text without contact details, and keeps a bare platform name", () => {
    expect(fixL5("Listings on Booking.com are common.").changes).toEqual([]);
  });
  it("removes the whole sentence carrying an email, URL, wa.me link or phone number", () => {
    for (const bad of ["Email hello@realinfo.id for more.", "See https://realinfo.id/plans.", "Message wa.me/628123456789 today.", "Call +62 823 4065 8006 now."]) {
      const r = fixL5(`Occupancy is 52%. ${bad} Anything else?`);
      expect(r.text).toBe("Occupancy is 52%. Anything else?");
      expect(r.changes).toHaveLength(1);
    }
  });
  it("does not split sentences on decimals or domain dots", () => {
    expect(splitSentences("Occupancy is 52.4% now. Email a@b.id please.")).toEqual(["Occupancy is 52.4% now. ", "Email a@b.id please."]);
  });
});
describe("L7 British spelling (fix)", () => {
  it("passes British spelling and the verb 'license'", () => expect(fixL7("We analyse behaviour and license data.").changes).toEqual([]));
  it("corrects the manual 2.7 list, keeping case", () => {
    const r = fixL7("Analyzing behavior, we realized modeling needs a rental license. Optimization helps.");
    expect(r.text).toBe("Analysing behaviour, we realised modelling needs a rental licence. Optimisation helps.");
  });
});
describe("applyProseFixes", () => {
  it("reports each check that changed something", () => {
    expect(applyProseFixes("Up — 🙂 analyzed.").applied.map((a) => a.id)).toEqual(["L1", "L2", "L7"]);
  });
});

// ---------------- C: components ----------------
describe("C1 schema", () => {
  it("keeps a valid metric strip and a valid chart", () => {
    expect(checkComponents([rv(strip()), line(4)], "enterprise").kept).toHaveLength(2);
  });
  it("drops unparseable JSON, unknown types and invalid fields", () => {
    const bad: Block[] = [
      { lang: "reid-visual", raw: "{not json", data: null },
      rv({ type: "map", geography: "x", window: "y" }),
      rv(strip({ items: [{ label: "Only one", value: 1, unit: "USD" }] })),
      rv({ type: "location_card", neighbourhood: "North Canggu" }),
      rv({ type: "plan_chip", data_type: "Occupancy", location: "Canggu" }),
    ];
    const r = checkComponents(bad, "enterprise");
    expect(r.kept).toHaveLength(0);
    expect(r.events.map((e) => e.id)).toEqual(["C1", "C1", "C1", "C1", "C1"]);
  });
  it("accepts a REID neighbourhood location card", () => {
    expect(checkComponents([rv({ type: "location_card", neighbourhood: "Pererenan" })], "free").kept).toHaveLength(1);
  });
});
describe("C2 at most two components and one chart", () => {
  it("passes two components with one chart", () => expect(checkComponents([rv(strip()), line(5)], "enterprise").events).toEqual([]));
  it("drops a second chart and a third component; chips do not count", () => {
    const chips = rv({ type: "follow_up_chips", chips: [{ label: "ADR by region", prompt: "Show ADR by region" }] });
    const r = checkComponents([line(4), line(5), rv(strip()), rv(strip()), chips], "enterprise");
    expect(r.kept.map((b) => b.data?.type)).toEqual(["line", "metric_strip", "follow_up_chips"]);
    expect(r.events.filter((e) => e.id === "C2")).toHaveLength(2);
  });
});
describe("C3 source and window", () => {
  it("drops a data component without a window", () => {
    expect(checkComponents([rv(strip({ window: undefined }))], "enterprise").events[0]).toMatchObject({ id: "C3", outcome: "dropped" });
  });
});
describe("C4 chart trigger", () => {
  it("keeps a 4-period line and a 3-item bar", () => {
    const bar = chart({ type: "bar", title: "t", xKey: "r", dataKeys: ["occupancy"], data: [{ r: "A", occupancy: 1 }, { r: "B", occupancy: 2 }, { r: "C", occupancy: 3 }] });
    expect(checkComponents([line(4), bar], "enterprise").events.filter((e) => e.id === "C4")).toEqual([]);
  });
  it("drops a 3-period line, a 2-item bar and an 11-item bar", () => {
    const bar = (n: number) => chart({ type: "bar", title: "t", xKey: "r", dataKeys: ["v"], data: Array.from({ length: n }, (_, i) => ({ r: `R${i}`, v: i })) });
    for (const b of [line(3), bar(2), bar(11)]) expect(checkComponents([b], "enterprise").events[0].id).toBe("C4");
  });
  it("drops a donut whose shares do not sum to 100", () => {
    const donut = rv({ type: "composition_donut", geography: "Bali-wide", window: "w", categories: ["A", "B"], shares: [40, 40], base_count: 100 });
    expect(checkComponents([donut], "enterprise").events[0].id).toBe("C4");
  });
});
describe("C5 change unit", () => {
  it("passes percent for ADR and points for occupancy", () => expect(checkComponents([rv(strip())], "enterprise").events).toEqual([]));
  it("drops occupancy change in percent, and zero change not written as flat", () => {
    const wrong = strip({ items: [{ label: "Occupancy", value: 52, unit: "pct", change: 2, change_unit: "pct" }, { label: "ADR", value: 151, unit: "USD", change: 0, change_unit: "pct" }] });
    const e = checkComponents([rv(wrong)], "enterprise").events[0];
    expect(e.id).toBe("C5");
    expect(e.findings).toHaveLength(2);
  });
});
describe("C6 location card and plan chip fields", () => {
  it("ignores extra fields the model added", () => {
    const r = checkComponents([rv({ type: "location_card", neighbourhood: "Canggu", region: "North Canggu" })], "reid_base");
    expect(r.kept[0].data).toEqual({ type: "location_card", neighbourhood: "Canggu" });
    expect(r.events[0]).toMatchObject({ id: "C6", outcome: "fixed" });
  });
});
describe("C7 follow-up chips", () => {
  it("keeps up to three chips of 2 to 5 words", () => {
    const chips = rv({ type: "follow_up_chips", chips: [{ label: "ADR by region", prompt: "p" }, { label: "Compare with Uluwatu", prompt: "p" }] });
    expect(checkComponents([chips], "enterprise").events).toEqual([]);
  });
  it("trims chips over three and labels outside 2 to 5 words", () => {
    const chips = rv({ type: "follow_up_chips", chips: [
      { label: "More", prompt: "p" }, { label: "ADR by region", prompt: "p" }, { label: "Occupancy by bedroom", prompt: "p" },
      { label: "Compare Uluwatu", prompt: "p" }, { label: "Supply trend", prompt: "p" }] });
    const r = checkComponents([chips], "enterprise");
    expect((r.kept[0].data!.chips as unknown[]).length).toBe(3);
    expect(r.events[0]).toMatchObject({ id: "C7", outcome: "trimmed" });
  });
});
describe("C8 estimates only in range band, calculator or method note", () => {
  it("allows a yield range band", () => {
    expect(checkComponents([rv({ type: "range_band", low: 7, high: 9, labels: ["low", "high"], scale: "pct", assumption: "50% opex" })], "free").events).toEqual([]);
  });
  it("drops a yield in a metric strip", () => {
    const s = strip({ items: [{ label: "Gross yield", value: 9.6, unit: "pct" }, { label: "Occupancy", value: 52, unit: "pct" }] });
    expect(checkComponents([rv(s)], "enterprise").events[0].id).toBe("C8");
  });
});

// ---------------- D: data ----------------
describe("D1 tier leak", () => {
  it("Member (free): regional figures and a figure-free neighbourhood notice pass", () => {
    expect(checkSentenceD1("North Badung occupancy averaged 55% for the 12 months to September 2026.", "free").leak).toBe(false);
    expect(checkSentenceD1("Detailed data for Padonan is available on REID Base Member.", "free").leak).toBe(false);
  });
  it("Member (free): a neighbourhood figure is a leak", () => {
    expect(checkSentenceD1("Canggu occupancy averaged 61%.", "free").leak).toBe(true);
    expect(checkSentenceD1("| Seminyak | $2,450 |", "free").leak).toBe(true);
  });
  it("Member (free): neighbourhood and region in one sentence is logged, not regenerated", () => {
    expect(checkSentenceD1("Padonan sits within North Badung, where occupancy averaged 55%.", "free")).toMatchObject({ leak: false, ambiguous: true });
  });
  it("every paid plan has full depth (DEV-14, Tom, 15 December 2026)", () => {
    for (const t of ["reid_base", "reid_base_pro", "enterprise"] as const) {
      expect(checkSentenceD1("Canggu three-bedroom leasehold villas average $420k.", t)).toMatchObject({ leak: false, ambiguous: false });
    }
    expect(checkSentenceD1("Canggu three-bedroom leasehold villas average $420k.", "free").leak).toBe(true);
  });
  it("strips a component carrying neighbourhood data for Member (free)", () => {
    expect(checkBlockD1(chart({ type: "bar", title: "Canggu leads", data: [] }), "free")).toHaveLength(1);
    expect(checkBlockD1(chart({ type: "bar", title: "Canggu leads", data: [] }), "reid_base")).toEqual([]);
    expect(checkBlockD1(rv({ type: "location_card", neighbourhood: "Canggu" }), "free")).toEqual([]);
  });
});
describe("D2 component values match the data", () => {
  it("passes values found in the rows (within rounding)", () => {
    expect(checkBlockD2(line(4), ctx({ rows: [{ occupancy: 50.2 }, { occupancy: 51 }, { occupancy: 52 }, { occupancy: 53 }] }))).toEqual([]);
  });
  it("flags a value not in the data", () => {
    const b = chart({ type: "line", title: "t", xKey: "m", dataKeys: ["adr"], data: [{ m: "a", adr: 999 }] });
    expect(checkBlockD2(b, ctx())).toEqual(["999 in chart is not in the data"]);
  });
  it("checks only REID cells in a comparison table", () => {
    const t = rv({ type: "comparison_table", geography: "g", window: "w", columns: [{ label: "Item" }, { label: "ADR", unit: "USD" }, { label: "Occ", unit: "pct" }],
      rows: [{ item: "Your villa", values: [175, 61], sources: ["user", "user"] }, { item: "North Badung", values: [162, 57.3] }] });
    expect(checkBlockD2(t, ctx({ sourceText: "ADR 162 occupancy 57.3" }))).toEqual([]);
    expect(checkBlockD2(t, ctx({ sourceText: "ADR 162" }))).toEqual(["57.3 in comparison_table is not in the data"]);
  });
  it("skips user inputs and derived figures", () => expect(checkBlockD2(rv(strip({ source: "user" })), ctx({ sourceText: "" }))).toEqual([]));
});
describe("D3 prose numbers trace to a source (log only)", () => {
  it("passes figures from the source, anchors and the user's message", () => {
    expect(checkD3("ADR is $162 against $151 Bali-wide; your $420k asking price.", ctx({ userMessage: "Listed at $420k" }))).toEqual([]);
  });
  it("lists figures with no source", () => expect(checkD3("ADR is $877.", ctx())).toEqual(["$877"]));
});
describe("D4 five property records or fewer", () => {
  it("leaves five records alone", () => expect(truncateRecords(rv({ type: "property_record_card", records: [1, 2, 3, 4, 5] }))).toEqual([]));
  it("truncates to five", () => {
    const b = rv({ type: "property_record_card", records: [1, 2, 3, 4, 5, 6, 7] });
    expect(truncateRecords(b)).toEqual(["7 records truncated to 5"]);
    expect((b.data!.records as unknown[]).length).toBe(5);
  });
});
describe("D5 window holds across the session (log only)", () => {
  const before = ["Occupancy for the 12 months to September 2026 was 52.4%."];
  it("passes the same window, or a move the reply explains", () => {
    expect(checkD5("For the 12 months to September 2026, ADR was $151.", before)).toEqual([]);
    expect(checkD5("Our data has since updated: for the 12 months to October 2026, ADR was $150.", before)).toEqual([]);
  });
  it("flags a silent window change", () => expect(checkD5("For the 12 months to October 2026, ADR was $150.", before)).toHaveLength(1));
});
describe("D6 minimum sample", () => {
  const b = line(4);
  it("keeps a block on a large sample, or when rows carry no count", () => {
    expect(checkBlockD6(b, [{ n: 40 }])).toBe("keep");
    expect(checkBlockD6(b, undefined)).toBe("keep");
  });
  it("marks 10 to 29 as low confidence and drops below 10", () => {
    expect(checkBlockD6(b, [{ total_properties: 15 }])).toBe("low_confidence");
    expect(checkBlockD6(b, [{ n: 6 }])).toBe("drop");
  });
});
describe("D7 prose does not repeat a component's numbers (log only)", () => {
  it("passes prose that interprets", () => expect(checkD7("Occupancy has climbed every month.", [line(4)])).toEqual([]));
  it("flags a repeated figure", () => expect(checkD7("Occupancy reached 53 in M4.", [line(4)])).toHaveLength(1));
});
describe("D8 regional proxy named in the component", () => {
  it("passes when the component names the place asked about, or a region", () => {
    expect(checkBlockD8(rv(strip({ geography: "North Badung" })), "How is Canggu?")).toEqual([]);
    expect(checkBlockD8(rv(strip({ geography: "Canggu" })), "How is Canggu?")).toEqual([]);
  });
  it("drops a component that stands in for the neighbourhood without saying so", () => {
    expect(checkBlockD8(line(4), "How is Canggu?")).toHaveLength(1);
  });
});

// ---------------- A and L detection, and the finished-reply path ----------------
describe("finished reply", () => {
  const good = "Canggu is holding up well on rental right now.\n\nOccupancy was 50 for the 12 months to September 2026, against 52.4% Bali-wide.\n\nWould you like ADR next?";
  it("reports every live check once when nothing fails", () => {
    const r = checkFinishedReply(good, ctx({ tier: "reid_base", sourceText: "50" }));
    expect(new Set(r.records.map((x) => x.checkId))).toEqual(new Set(LIVE_CHECK_IDS));
    expect(r.records.filter((x) => !["pass", "not_applicable"].includes(x.outcome))).toEqual([]);
  });
  it("logs A1, A2, L3, L6 and L9 failures without changing the text", () => {
    const bad = "Interestingly, occupancy was 0% change. Our knowledge base shows it. Let me know if you have any questions.";
    const r = checkFinishedReply(bad, ctx());
    const failed = r.records.filter((x) => x.outcome === "fail").map((x) => x.checkId);
    for (const id of ["A2", "L3", "L6", "L9"]) expect(failed).toContain(id);
    expect(r.text).toBe(bad);
  });
  it("strips leaking sentences only when asked (after regeneration)", () => {
    const leaky = "Canggu is popular. Canggu occupancy hit 61%. Would you like the North Badung view?";
    expect(checkFinishedReply(leaky, ctx({ tier: "free" })).leak).toBe(true);
    const stripped = checkFinishedReply(leaky, ctx({ tier: "free" }), { stripLeaks: true });
    expect(stripped.text).toBe("Canggu is popular. Would you like the North Badung view?");
    expect(stripped.leak).toBe(false);
  });
});

// ---------------- Stream checker ----------------
function streamThrough(reply: string, c: DataContext, size: number) {
  let out = "";
  const sc = new StreamChecker(c, (t) => (out += t));
  for (let i = 0; i < reply.length; i += size) { sc.push(reply.slice(i, i + size)); if (sc.leaked) break; }
  const end = sc.end();
  return { out, sc, end };
}
describe("sentence-buffered stream", () => {
  const reply = "Here is the picture — briefly.\n\nOccupancy was 52.4% for the 12 months to September 2026.\n\n```chart\n" +
    JSON.stringify({ type: "line", title: "Occupancy rose", xKey: "m", dataKeys: ["occupancy"], data: [50, 51, 52, 53].map((v, i) => ({ m: `Q${i + 1}`, occupancy: v })) }) +
    "\n```\n\n```json\n{\"raw\": true}\n```\n\nWould you like ADR next?";

  it("gives the same output whatever the chunk size", () => {
    const outs = [1, 3, 7, 50, 10000].map((n) => streamThrough(reply, ctx(), n).out);
    for (const o of outs) expect(o).toBe(outs[0]);
    expect(outs[0]).toContain("Here is the picture, briefly.");
    expect(outs[0]).toContain("```chart\n");
    expect(outs[0]).toContain('```json\n{"raw": true}\n```');
    expect(outs[0]).toContain("Would you like ADR next?");
  });
  it("never sends a sentence until it is complete", () => {
    const sent: string[] = [];
    const sc = new StreamChecker(ctx(), (t) => sent.push(t));
    sc.push("Occupancy rose to 52");
    expect(sent).toEqual([]);
    sc.push(".4% this year. Next");
    expect(sent).toEqual(["Occupancy rose to 52.4% this year. "]);
  });
  it("holds a chart until its fence closes", () => {
    const sent: string[] = [];
    const sc = new StreamChecker(ctx(), (t) => sent.push(t));
    sc.push('Intro.\n\n```chart\n{"type":"line"');
    expect(sent.join("")).not.toContain("```");
  });
  it("stops before a leaking sentence for Member (free)", () => {
    const { out, sc, end } = streamThrough("Canggu is popular. Canggu occupancy hit 61% this year. More text.", ctx({ tier: "free" }), 4);
    expect(out).toBe("Canggu is popular. ");
    expect(sc.leaked).toBe(true);
    expect(end.records.find((r) => r.checkId === "D1")?.outcome).toBe("regenerated");
  });
  it("drops a block that never closes", () => {
    const { out, end } = streamThrough('Intro.\n\n```chart\n{"type":"line"', ctx(), 5);
    expect(out).toBe("Intro.\n\n");
    expect(end.records.find((r) => r.checkId === "C1")?.outcome).toBe("dropped");
  });
  it("splits sentences at terminal punctuation plus space, or a newline", () => {
    expect(completeSentences("One. Two 52.4% three! Four", false)).toEqual({ complete: ["One. ", "Two 52.4% three! "], rest: "Four" });
  });
});

describe("check log rows", () => {
  it("one row per record, findings capped", () => {
    const rows = toRows(
      { replyId: "00000000-0000-0000-0000-000000000000", functionVersion: "reid-chat-v2", promptVersion: "x", mode: "data-analyst", tier: "free", dataPath: "rag" },
      [{ checkId: "L1", outcome: "fixed", severity: "low", findings: Array(20).fill("x".repeat(500)) }],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].findings).toHaveLength(10);
    expect(rows[0].findings[0]).toHaveLength(300);
  });
});

describe("misformed component fence (15 December 2026)", () => {
  const chips = '{"type":"follow_up_chips","chips":[{"label":"HGB vs Hak Pakai","prompt":"What is the difference between HGB and Hak Pakai?"}]}';
  const reply = `HGB is a land title.\n\nAre you looking at HGB for a development?\n\nreid-visual\n\`\`\`json\n${chips}\n\`\`\``;
  const ctx: DataContext = { tier: "enterprise", userMessage: "How long does HGB last?", previousReplies: [], sourceText: "" };
  it("repairs it in the finished reply", () => {
    const r = checkFinishedReply(reply, ctx);
    expect(r.text).not.toMatch(/(^|\n)reid-visual\n/);
    expect(r.text).not.toContain("```json");
    expect(r.text).toContain("```reid-visual");
  });
  it.each([1, 4, 13, 50])("repairs it while streaming (chunks of %i)", (size) => {
    let out = "";
    const sc = new StreamChecker(ctx, (t) => { out += t; });
    for (let i = 0; i < reply.length; i += size) sc.push(reply.slice(i, i + size));
    sc.end();
    expect(out).not.toMatch(/(^|\n)reid-visual\n/);
    expect(out).not.toContain("```json");
    expect(out).toContain("```reid-visual");
    expect(out).toContain("Are you looking at HGB for a development?");
  });
});
