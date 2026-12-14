// Managed in code. Do not edit through Lovable.
//
// Data checks D1 to D8 (Response Make-up Brief Section 7; manual 3.3, 4.2, 4.3, 4.6, 4.7).
// D1 (tier leak) and D2 (component values against the data) are hard fails.
// D3 is heuristic and only logs. Paid-tier depth breaches log only until Tom confirms the split
// (config/checks.json paidDepthEnforced; config/tiers.json confirmed).

import type { DisclaimerDecision } from "./advice.ts";
import { PROMPT_DATA } from "../prompts.generated.ts";
import type { Block } from "./components.ts";
import { stripFencedBlocks } from "./text.ts";
import { splitSentences } from "./fixes.ts";

export type TierId = "free" | "reid_base" | "reid_base_pro" | "enterprise";

export interface DataContext {
  tier: TierId;
  /** The user's latest message, typed text only. */
  userMessage: string;
  /** Earlier assistant replies in this conversation, oldest first. */
  previousReplies: string[];
  /** Rows returned by the SQL path, if this reply used one. */
  rows?: Array<Record<string, unknown>>;
  /** Every other text the model was given figures in: RAG content, fresh market context, scraped listing, attachments. */
  sourceText: string;
  /** The server's decision on the financial disclaimer (A4). Unset: the model's own judgement stands. */
  disclaimer?: DisclaimerDecision;
}

export interface DataEvent {
  id: "D1" | "D2" | "D3" | "D4" | "D5" | "D6" | "D7" | "D8";
  outcome: "fail" | "dropped" | "trimmed" | "marked" | "regenerate";
  severity: "low" | "high";
  findings: string[];
}

const cfg = PROMPT_DATA.checks;
const LOCATIONS = PROMPT_DATA.locations;
const REGIONS = new Set(LOCATIONS.map((l) => l.region.toLowerCase()).filter((r) => r !== "other" && r !== "non bali"));
/** Neighbourhood names that are not also a REID region name, and not catch-all "Other ..." rows. */
const NEIGHBOURHOOD_NAMES = LOCATIONS
  .filter((l) => l.region !== "Non Bali" && !/^other\b/i.test(l.name) && !REGIONS.has(l.name.toLowerCase()))
  .map((l) => l.name)
  .sort((a, b) => b.length - a.length);
const NEIGHBOURHOOD_RE = new RegExp(`\\b(${NEIGHBOURHOOD_NAMES.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[\\s-]")).join("|")})\\b`, "i");
const REGION_RE = new RegExp(`\\b(${[...REGIONS].join("|")}|bali-wide|island-wide|across bali)\\b`, "i");

/** REID neighbourhoods named in a text, as their config entries (no regions, no "Other ..." rows). */
export function namedNeighbourhoods(text: string): Array<{ name: string; region: string }> {
  const found = text.match(new RegExp(NEIGHBOURHOOD_RE.source, "gi")) ?? [];
  const norm = (n: string) => n.toLowerCase().replace(/[\s-]+/g, " ");
  const names = [...new Set(found.map(norm))];
  return names
    .map((n) => LOCATIONS.find((l) => norm(l.name) === n))
    .filter((l): l is (typeof LOCATIONS)[number] => !!l)
    .map((l) => ({ name: l.name, region: l.region }));
}

// ---- D1 fix for Member (free): "North Badung (Canggu)" or "Canggu (North Badung)" beside a regional figure ----
// Approved by Tom, 13 December 2026, after the Phase 5 eval. For a Member every figure is regional, so a
// neighbourhood name in brackets next to the region (or the region in brackets after a neighbourhood)
// is reduced to the region name. Form only: the figure already describes the region.
const escName = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[\\s-]");
const REGION_NAMES = [...new Set(LOCATIONS.map((l) => l.region).filter((r) => !["other", "non bali"].includes(r.toLowerCase())))]
  .sort((a, b) => b.length - a.length);
const HOOD_LIST = `(?:${NEIGHBOURHOOD_NAMES.map(escName).join("|")})(?:\\s*(?:,\\s*(?:and\\s+)?|and|&|/)\\s*(?:${NEIGHBOURHOOD_NAMES.map(escName).join("|")}))*`;
const REGION_ALT = REGION_NAMES.map(escName).join("|");
// Any bracket after a region name that names a neighbourhood: "(Canggu)", "(encompassing Berawa, Canggu, and Umalas)".
const REGION_THEN_BRACKET = new RegExp(`\\b(${REGION_ALT})\\s*\\(([^()\\n]{1,120})\\)`, "gi");
const HOODS_THEN_REGION = new RegExp(`\\b${HOOD_LIST}\\s*\\(\\s*(${REGION_ALT})\\s*\\)`, "gi");

/**
 * Member only. "Region (Neighbourhood ...)" presents regional data as neighbourhood data, so it is
 * reduced to the region in every sentence. "Neighbourhood (Region)" is the manual's first-reference
 * form and is reduced only in a sentence that carries a figure.
 */
export function fixRegionLabels(sentence: string): { text: string; changes: string[] } {
  const changes: string[] = [];
  let text = sentence.replace(REGION_THEN_BRACKET, (m, region: string, inner: string) => {
    if (!NEIGHBOURHOOD_RE.test(inner)) return m;
    changes.push(`${m} -> ${region}`);
    return region;
  });
  if (figuresIn(text).length) {
    text = text.replace(HOODS_THEN_REGION, (m, region) => { changes.push(`${m} -> ${region}`); return region; });
  }
  return { text, changes };
}

/**
 * A figure that is data, not a year, a bedroom count, "12 months" or a list number.
 * Matches $ amounts, percentages, per-sqm values and plain numbers of 2+ digits.
 */
const FIGURE_RE = /\$\s?\d[\d,]*(?:\.\d+)?(?:[kKmMbB]\b)?|\b\d+(?:\.\d+)?\s?(?:%|percentage points?|pp\b|sqm|sq m)|\b\d{1,3}(?:,\d{3})+\b|\b\d{2,}(?:\.\d+)?\b/g;
const NOT_A_FIGURE = /^(?:19|20)\d{2}$|^12$|^24$|^36$/;

export function figuresIn(text: string): string[] {
  return (text.match(FIGURE_RE) ?? []).map((f) => f.trim()).filter((f) => !NOT_A_FIGURE.test(f));
}

/** Numeric value of a figure string: "$151" -> 151, "$300k" -> 300000, "52.4%" -> 52.4, "1,234" -> 1234. */
export function figureValue(f: string): number | null {
  const m = f.replace(/,/g, "").match(/(\d+(?:\.\d+)?)([kKmMbB]\b)?/);
  if (!m) return null;
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] ?? "").toLowerCase() as "k" | "m" | "b"] ?? 1;
  return parseFloat(m[1]) * mult;
}

/** True when v matches some known value within rounding (also as a share, x100 or /100, and in thousands). */
export function traces(v: number, known: number[]): boolean {
  const tol = cfg.numberTolerance;
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(tol.absolute, Math.abs(b) * tol.relative);
  return known.some((k) => near(v, k) || near(v, k * 100) || near(v * 100, k) || near(v, Math.round(k / 1000) * 1000) || near(v, Math.round(k)));
}

/** Every number the model was given: query rows, anchors, source text and the user's own messages. */
export function knownNumbers(ctx: DataContext): number[] {
  const out: number[] = [];
  for (const r of ctx.rows ?? []) for (const v of Object.values(r)) {
    const n = typeof v === "number" ? v : typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? parseFloat(v) : NaN;
    if (Number.isFinite(n)) out.push(n, Math.abs(n));
  }
  for (const f of PROMPT_DATA.anchors.figures) { out.push(f.value); if ("change" in f && typeof f.change === "number") out.push(Math.abs(f.change)); }
  for (const t of [ctx.sourceText, ctx.userMessage]) for (const m of t.matchAll(/\d[\d,]*(?:\.\d+)?\s?[kKmMbB]?\b/g)) {
    const v = figureValue(m[0]); if (v !== null) out.push(v);
  }
  return out;
}

// ---------- D1: tier leak in prose ----------

export interface SentenceLeak { leak: boolean; ambiguous: boolean; findings: string[]; }

const BREAKDOWN_RE: Record<string, RegExp> = {
  bedroom: /\b(?:[1-6]|one|two|three|four|five|six)[\s-]?(?:bed(?:room)?s?|br)\b/i,
  tenure: /\b(?:leasehold|freehold)\b/i,
  segment: /\b(?:villas?|apartments?|segment)\b/i,
  contract_type: /\b(?:contract type|monthly rental|yearly rental|annual rental)\b/i,
  management_type: /\b(?:professionally managed|self[- ]managed|management type|individual hosts?)\b/i,
};

/**
 * Check one sentence of prose for data the tier does not include.
 * Member (free): a neighbourhood figure is a leak, unless the sentence also names its region
 * or Bali-wide (then it may be a regional figure in a sentence that orients the reader: logged as
 * ambiguous, not regenerated). Paid tiers: breakdowns beyond the tier's depth are logged only.
 */
export function checkSentenceD1(sentence: string, tier: TierId): SentenceLeak {
  const figures = figuresIn(sentence);
  if (!figures.length) return { leak: false, ambiguous: false, findings: [] };
  const place = sentence.match(NEIGHBOURHOOD_RE)?.[0];
  if (tier === "free") {
    if (!place) return { leak: false, ambiguous: false, findings: [] };
    const finding = `${place}: ${figures.join(", ")} in "${sentence.trim().slice(0, 160)}"`;
    return REGION_RE.test(sentence)
      ? { leak: false, ambiguous: true, findings: [finding] }
      : { leak: true, ambiguous: false, findings: [finding] };
  }
  if (!place) return { leak: false, ambiguous: false, findings: [] };
  const allowed = new Set<string>(PROMPT_DATA.tiers.tiers[tier].depth.breakdowns as readonly string[]);
  const beyond = Object.entries(BREAKDOWN_RE).filter(([k, re]) => !allowed.has(k) && re.test(sentence)).map(([k]) => k);
  // "villa" alone is how most replies describe the market; only count segment when it is paired with another cut.
  const real = beyond.filter((k) => k !== "segment" || beyond.length > 1);
  if (!real.length) return { leak: false, ambiguous: false, findings: [] };
  return {
    leak: cfg.paidDepthEnforced,
    ambiguous: !cfg.paidDepthEnforced,
    findings: [`${place} ${real.join(" and ")} breakdown beyond ${PROMPT_DATA.tiers.tiers[tier].displayName}: "${sentence.trim().slice(0, 160)}"`],
  };
}

/** D1 on a component: any neighbourhood geography for Member (free) is stripped. */
export function checkBlockD1(b: Block, tier: TierId): string[] {
  if (tier !== "free" || !b.data) return [];
  const d = b.data;
  if (d.type === "location_card" || d.type === "plan_chip" || d.type === "follow_up_chips") return [];
  const text = JSON.stringify(d);
  const place = text.match(NEIGHBOURHOOD_RE)?.[0];
  return place ? [`${b.lang === "chart" ? "chart" : String(d.type)} carries ${place} data for Member (free)`] : [];
}

// ---------- D2: component values match the data ----------
function blockNumbers(b: Block): number[] {
  const d = b.data;
  if (!d) return [];
  const nums: number[] = [];
  const walk = (v: unknown, key = "") => {
    if (typeof v === "number" && !/^(?:change|base_count|lease_years|opex_pct)$/.test(key)) nums.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  if (b.lang === "chart") {
    for (const row of (d.data as Array<Record<string, unknown>>) ?? []) for (const k of (d.dataKeys as string[]) ?? []) walk(row[k], k);
  } else if (d.type === "comparison_table") {
    // Only cells marked as REID data are REID figures (user and derived cells are labelled).
    for (const r of (d.rows as Array<Record<string, unknown>>) ?? []) {
      const sources = Array.isArray(r.sources) ? r.sources : [];
      ((r.values as unknown[]) ?? []).forEach((v, i) => { if (!sources[i] || sources[i] === "REID") walk(v); });
    }
  } else walk(d);
  return nums;
}

export function checkBlockD2(b: Block, ctx: DataContext, known = knownNumbers(ctx)): string[] {
  const d = b.data;
  if (!d || ["location_card", "plan_chip", "follow_up_chips", "method_note", "yield_calculator", "range_band"].includes(String(d.type))) return [];
  // User inputs and derived figures are labelled as such (brief 6.1) and are not REID data.
  if (d.source === "user" || d.source === "derived") return [];
  return blockNumbers(b).filter((v) => !traces(v, known)).map((v) => `${v} in ${b.lang === "chart" ? "chart" : String(d.type)} is not in the data`);
}

// ---------- D3: every number in the prose traces to a source (heuristic, log only) ----------
export function checkD3(reply: string, ctx: DataContext, known = knownNumbers(ctx)): string[] {
  const prose = stripFencedBlocks(reply);
  const out: string[] = [];
  for (const f of figuresIn(prose)) {
    const v = figureValue(f);
    if (v === null || v <= 10) continue; // small counts and bedroom numbers are not checked
    if (!traces(v, known)) out.push(f);
  }
  return [...new Set(out)];
}

// ---------- D4: five property records or fewer ----------
export function truncateRecords(b: Block): string[] {
  const d = b.data;
  if (!d || d.type !== "property_record_card" || !Array.isArray(d.records)) return [];
  if (d.records.length <= cfg.maxPropertyRecords) return [];
  const n = d.records.length;
  d.records = d.records.slice(0, cfg.maxPropertyRecords);
  return [`${n} records truncated to ${cfg.maxPropertyRecords}`];
}

// ---------- D5: the window holds across the session (log only) ----------
const WINDOW_RE = /12 months to (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})/gi;
export function checkD5(reply: string, previousReplies: string[]): string[] {
  const now = [...reply.matchAll(WINDOW_RE)].map((m) => `${m[1]} ${m[2]}`.toLowerCase());
  if (!now.length) return [];
  const before = new Set(previousReplies.flatMap((r) => [...r.matchAll(WINDOW_RE)].map((m) => `${m[1]} ${m[2]}`.toLowerCase())));
  if (!before.size) return [];
  const changed = [...new Set(now)].filter((w) => !before.has(w));
  if (!changed.length || /\b(?:updated|refreshed|now includes|has since)\b/i.test(reply)) return [];
  return [`window moved to "12 months to ${changed.join(", ")}" from "${[...before].join(", ")}" without saying the data updated`];
}

// ---------- D6: sample at or above the minimum count ----------
const COUNT_KEY = /^(?:n|count|records?|listings?|sample(?:_size)?|properties|num_\w+|\w+_count|total_\w+)$/i;
/** Smallest sample count in the query rows, if the rows carry one. */
export function minSample(rows?: Array<Record<string, unknown>>): number | null {
  if (!rows?.length) return null;
  const counts = rows.flatMap((r) => Object.entries(r).filter(([k, v]) => COUNT_KEY.test(k) && typeof v === "number").map(([, v]) => v as number));
  return counts.length ? Math.min(...counts) : null;
}
export function checkBlockD6(b: Block, rows?: Array<Record<string, unknown>>): "keep" | "low_confidence" | "drop" {
  if (!b.data || ["location_card", "plan_chip", "follow_up_chips", "method_note", "yield_calculator"].includes(String(b.data.type))) return "keep";
  const n = minSample(rows);
  if (n === null) return "keep";
  if (n < cfg.minSample.drop) return "drop";
  if (n < cfg.minSample.lowConfidence) return "low_confidence";
  return "keep";
}

// ---------- D7: prose does not repeat a component's numbers (log only) ----------
export function checkD7(reply: string, kept: Block[]): string[] {
  const prose = figuresIn(stripFencedBlocks(reply)).map(figureValue).filter((v): v is number => v !== null && v > 10);
  const out: string[] = [];
  for (const b of kept) for (const v of blockNumbers(b)) if (v > 10 && prose.some((p) => Math.abs(p - v) < 0.05)) out.push(`${v} appears in prose and in ${b.lang === "chart" ? "chart" : String(b.data?.type)}`);
  return [...new Set(out)];
}

// ---------- D8: a regional proxy is named in the component ----------
export function checkBlockD8(b: Block, userMessage: string): string[] {
  if (!b.data || ["location_card", "plan_chip", "follow_up_chips", "method_note"].includes(String(b.data.type))) return [];
  const asked = userMessage.match(NEIGHBOURHOOD_RE)?.[0];
  if (!asked) return [];
  const text = JSON.stringify(b.data);
  if (new RegExp(`\\b${asked}\\b`, "i").test(text)) return [];
  if (REGION_RE.test(text)) return [];
  return [`user asked about ${asked}; the component shows other data without naming the region or Bali-wide`];
}

/** Split prose into sentences for D1 while streaming or on a finished reply. */
export function proseSentences(text: string): string[] {
  return stripFencedBlocks(text).split(/\n+/).flatMap((p) => splitSentences(p)).map((s) => s.trim()).filter(Boolean);
}
