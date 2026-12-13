// Managed in code. Do not edit through Lovable.
//
// Component checks C1 to C8 (Response Make-up Brief Sections 4 to 6 and 7).
// Applied to every fenced block in a reply: ```reid-visual``` components (Phase 4 renderer) and
// the interim ```chart``` blocks the current front end renders.
// Actions follow the brief: drop, drop extras, ignore extra fields or trim. Never rewrite meaning.

// Imports UI_CONFIG, not the prompts, because the front end runs this same validation (Phase 4).
import { UI_CONFIG } from "../ui-config.generated.ts";

export type BlockLang = "reid-visual" | "chart";

export interface Block {
  lang: BlockLang;
  raw: string;
  /** Parsed JSON, or null when it does not parse. */
  data: Record<string, unknown> | null;
}

export interface ComponentEvent {
  id: "C1" | "C2" | "C3" | "C4" | "C5" | "C6" | "C7" | "C8";
  outcome: "fail" | "dropped" | "trimmed" | "fixed";
  findings: string[];
  blockType?: string;
}

const cfg = UI_CONFIG.checks;
const NEIGHBOURHOODS = new Set(UI_CONFIG.locations.map((l) => l.name.toLowerCase()));

export const COMPONENT_TYPES = [
  "metric_strip", "comparison_table", "location_card", "range_band", "trend_line", "bar_comparison",
  "composition_donut", "yield_calculator", "method_note", "stat_card", "follow_up_chips",
  "property_record_card", "plan_chip",
] as const;
export type ComponentType = (typeof COMPONENT_TYPES)[number];

/** Components that carry REID figures and so need geography and window (brief 6.1, check C3). */
const DATA_COMPONENTS = new Set<string>([
  "metric_strip", "comparison_table", "trend_line", "bar_comparison", "composition_donut", "stat_card", "property_record_card",
]);
const CHART_COMPONENTS = new Set<string>(["trend_line", "bar_comparison", "composition_donut"]);
/** Where an estimate may appear (brief 6.2, check C8). */
const ESTIMATE_COMPONENTS = new Set<string>(["range_band", "yield_calculator", "method_note"]);

const SOURCES = new Set(["REID", "user", "derived"]);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isArr = (v: unknown): v is unknown[] => Array.isArray(v);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Pull fenced ```reid-visual``` and ```chart``` blocks out of a reply, with their positions. */
export function extractBlocks(text: string): Array<Block & { start: number; end: number }> {
  const out: Array<Block & { start: number; end: number }> = [];
  for (const m of text.matchAll(/```(reid-visual|chart)[ \t]*\n([\s\S]*?)\n?```/g)) {
    let data: Record<string, unknown> | null = null;
    try {
      const parsed = JSON.parse(m[2].trim());
      data = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch { /* stays null */ }
    out.push({ lang: m[1] as BlockLang, raw: m[2], data, start: m.index!, end: m.index! + m[0].length });
  }
  return out;
}

export function blockType(b: Block): string {
  if (b.lang === "chart") return `chart:${String(b.data?.type ?? "unknown")}`;
  return String(b.data?.type ?? "unknown");
}

export function isChart(b: Block): boolean {
  return b.lang === "chart" || CHART_COMPONENTS.has(String(b.data?.type));
}

// ---------- C1: parses and matches its type's schema ----------

function schemaErrors(b: Block, tier: string): string[] {
  const d = b.data;
  if (!d) return ["block is not a JSON object"];
  const e: string[] = [];
  if (b.lang === "chart") {
    if (!["line", "bar", "pie"].includes(String(d.type))) e.push(`chart type "${d.type}" is not line, bar or pie`);
    if (!isStr(d.title)) e.push("chart title missing");
    if (!isStr(d.xKey)) e.push("xKey missing");
    if (!isArr(d.dataKeys) || !d.dataKeys.length || !d.dataKeys.every(isStr)) e.push("dataKeys missing");
    if (!isArr(d.data) || !d.data.length) e.push("data missing");
    else if (isStr(d.xKey) && isArr(d.dataKeys)) {
      d.data.forEach((row, i) => {
        const r = obj(row);
        if (!(String(d.xKey) in r)) e.push(`row ${i} has no ${d.xKey}`);
        for (const k of d.dataKeys as string[]) if (!isNum(r[k])) e.push(`row ${i} ${k} is not a number`);
      });
    }
    return e;
  }
  const t = String(d.type);
  if (!COMPONENT_TYPES.includes(t as ComponentType)) return [`unknown component type "${t}"`];
  switch (t) {
    case "metric_strip":
      if (!isArr(d.items) || d.items.length < 2 || d.items.length > 4) e.push("metric_strip needs 2 to 4 items");
      else d.items.forEach((it, i) => {
        const x = obj(it);
        if (!isStr(x.label) || !isNum(x.value) || !isStr(x.unit)) e.push(`item ${i} needs label, value and unit`);
      });
      break;
    case "comparison_table": {
      // columns[0] is the item column; each row has one value per remaining column.
      const cols = isArr(d.columns) ? d.columns.map(obj) : [];
      if (cols.length < 3) e.push("comparison_table needs 3 or more columns");
      else if (!cols.every((c) => isStr(c.label))) e.push("every column needs a label");
      if (!isArr(d.rows) || d.rows.length < 2 || d.rows.length > 5) e.push("comparison_table needs 2 to 5 rows");
      else d.rows.map(obj).forEach((r, i) => {
        if (!isStr(r.item)) e.push(`row ${i} needs an item`);
        if (!isArr(r.values) || r.values.length !== cols.length - 1 || !r.values.every((v) => v === null || isNum(v)))
          e.push(`row ${i} needs ${Math.max(cols.length - 1, 0)} numeric values (null for not available)`);
        if (r.sources !== undefined && (!isArr(r.sources) || r.sources.length !== cols.length - 1 || !r.sources.every((x) => SOURCES.has(String(x)))))
          e.push(`row ${i} sources must be REID, user or derived, one per value`);
      });
      break;
    }
    case "location_card":
      if (!isStr(d.neighbourhood)) e.push("location_card needs a neighbourhood");
      else if (!NEIGHBOURHOODS.has(String(d.neighbourhood).toLowerCase())) e.push(`"${d.neighbourhood}" is not a REID neighbourhood (manual 3.6)`);
      break;
    case "range_band":
      if (!isNum(d.low) || !isNum(d.high) || (d.low as number) > (d.high as number)) e.push("range_band needs low <= high");
      if (!isStr(d.assumption)) e.push("range_band needs an assumption line");
      break;
    case "trend_line":
      if (!isStr(d.title)) e.push("trend_line needs a title");
      if (!isArr(d.periods) || !d.periods.length || !d.periods.every(isStr)) e.push("trend_line needs periods");
      if (!isArr(d.series) || d.series.length < 1 || d.series.length > 2) e.push("trend_line needs one or two series");
      else d.series.forEach((s, i) => {
        const x = obj(s);
        if (!isStr(x.label) || !isStr(x.unit)) e.push(`series ${i} needs label and unit`);
        if (!isArr(x.values) || !x.values.every(isNum)) e.push(`series ${i} values must be numbers`);
        else if (isArr(d.periods) && x.values.length !== d.periods.length) e.push(`series ${i} length does not match periods`);
      });
      if (d.incomplete !== undefined && (!isArr(d.incomplete) || !isArr(d.periods) || d.incomplete.length !== d.periods.length))
        e.push("incomplete needs one flag per period");
      break;
    case "bar_comparison":
      if (!isStr(d.title)) e.push("bar_comparison needs a title");
      if (!isArr(d.items) || !d.items.length || !d.items.every(isStr)) e.push("bar_comparison needs items");
      if (d.reference !== undefined && (!isStr(obj(d.reference).label) || !isNum(obj(d.reference).value))) e.push("reference needs label and value");
      if (!isArr(d.values) || !d.values.every(isNum)) e.push("bar_comparison values must be numbers");
      else if (isArr(d.items) && d.values.length !== d.items.length) e.push("bar_comparison items and values differ in length");
      if (!isStr(d.unit)) e.push("bar_comparison needs a unit");
      break;
    case "composition_donut":
      if (!isArr(d.categories) || !isArr(d.shares) || d.categories.length !== d.shares.length || !d.categories.every(isStr) || !d.shares.every(isNum))
        e.push("composition_donut needs matching categories and numeric shares");
      if (!isNum(d.base_count)) e.push("composition_donut needs a base_count");
      break;
    case "yield_calculator":
      for (const k of ["price", "adr", "occupancy"]) if (!isNum(d[k]) || (d[k] as number) <= 0) e.push(`yield_calculator needs a positive ${k}`);
      if (isNum(d.occupancy) && (d.occupancy as number) > 100) e.push("occupancy is a percentage, 0 to 100");
      if (d.opex_pct !== undefined && (!isNum(d.opex_pct) || (d.opex_pct as number) < 0 || (d.opex_pct as number) >= 100)) e.push("opex_pct must be 0 to 99");
      if (d.lease_years !== undefined && d.lease_years !== null && (!isNum(d.lease_years) || (d.lease_years as number) <= 0)) e.push("lease_years must be positive");
      break;
    case "method_note":
      if (!isArr(d.formula) || !d.formula.length) e.push("method_note needs formula lines");
      break;
    case "stat_card":
      if (!isStr(d.label) || !isNum(d.figure) || !isStr(d.unit)) e.push("stat_card needs label, figure and unit");
      break;
    case "follow_up_chips":
      if (!isArr(d.chips)) e.push("follow_up_chips needs chips");
      break;
    case "property_record_card":
      if (!isArr(d.records) || !d.records.length) e.push("property_record_card needs records");
      else d.records.map(obj).forEach((r, i) => {
        if (!isStr(r.micro_location) || !isNum(r.price)) e.push(`record ${i} needs micro_location and price`);
        if (r.tenure !== undefined && !["leasehold", "freehold"].includes(String(r.tenure))) e.push(`record ${i} tenure must be leasehold or freehold`);
      });
      break;
    case "plan_chip":
      if (!isStr(d.data_type)) e.push("plan_chip needs data_type");
      if (tier === "enterprise") e.push("plan_chip is never shown on REID Base Enterprise");
      break;
  }
  return e;
}

// ---------- C3: geography and window present ----------
function missingSourceFields(b: Block): string[] {
  if (b.lang === "chart" || !b.data || !DATA_COMPONENTS.has(String(b.data.type))) return [];
  const m: string[] = [];
  if (!isStr(b.data.geography)) m.push("geography");
  if (!isStr(b.data.window)) m.push("window");
  return m;
}

// ---------- C4: chart trigger met (brief Section 5) ----------
function chartTriggerErrors(b: Block): string[] {
  const d = b.data!;
  if (b.lang === "chart") {
    const n = isArr(d.data) ? d.data.length : 0;
    const keys = isArr(d.dataKeys) ? d.dataKeys.length : 0;
    if (d.type === "line" && n < 4) return [`line chart has ${n} periods; needs 4 or more`];
    if (d.type === "line" && keys > 2) return [`line chart has ${keys} series; at most 2`];
    if (d.type === "bar" && !d.stacked && (n < 3 || n > 10)) return [`bar chart has ${n} items; needs 3 to 10`];
    if (d.type === "pie" && n > 5) return [`pie chart has ${n} categories; at most 5`];
    return [];
  }
  switch (d.type) {
    case "trend_line": {
      const n = isArr(d.periods) ? d.periods.length : 0;
      if (n < 4) return [`trend_line has ${n} periods; needs 4 or more`];
      const series = isArr(d.series) ? d.series.map((s) => String(obj(s).label ?? obj(s).metric ?? "").toLowerCase()) : [];
      if (series.length === 2 && !(series.some((s) => /adr|daily rate/.test(s)) && series.some((s) => /occupancy/.test(s))))
        return ["two-axis trend_line is only allowed for ADR with occupancy"];
      return [];
    }
    case "bar_comparison": {
      const n = isArr(d.items) ? d.items.length : 0;
      return n < 3 || n > 10 ? [`bar_comparison has ${n} items; needs 3 to 10`] : [];
    }
    case "composition_donut": {
      const shares = isArr(d.shares) ? (d.shares as number[]) : [];
      if (shares.length > 5) return [`composition_donut has ${shares.length} categories; at most 5`];
      const sum = shares.reduce((a, b) => a + (isNum(b) ? b : 0), 0);
      return Math.abs(sum - 100) > 1 ? [`composition_donut shares sum to ${sum}, not 100`] : [];
    }
  }
  return [];
}

// ---------- C5: change unit matches the metric ----------
const RATE_METRIC = /occupancy|yield|share|proportion|percent of|% of/i;
export function expectedChangeUnit(label: string, unit: string): "pp" | "pct" {
  return unit === "pct" || unit === "%" || RATE_METRIC.test(label) ? "pp" : "pct";
}
function changeUnitErrors(b: Block): string[] {
  const d = b.data!;
  const items: Array<Record<string, unknown>> =
    d.type === "metric_strip" && isArr(d.items) ? d.items.map(obj)
      : d.type === "stat_card" ? [{ label: d.label, unit: d.unit ?? "", change: d.change, change_unit: d.change_unit }]
      : [];
  const e: string[] = [];
  for (const it of items) {
    if (it.change === undefined || it.change === null) continue;
    const label = String(it.label ?? "");
    if (it.change === 0) {
      if (it.change_unit !== "flat") e.push(`${label}: zero change must be "flat"`);
      continue;
    }
    const want = expectedChangeUnit(label, String(it.unit ?? ""));
    if (it.change_unit !== want) e.push(`${label}: change_unit "${it.change_unit}" should be "${want}"`);
  }
  return e;
}

// ---------- C6: K3 and K13 carry only allowed fields ----------
const ALLOWED_FIELDS: Record<string, string[]> = {
  location_card: ["type", "neighbourhood"],
  plan_chip: ["type", "data_type", "location"],
};

// ---------- C7: three chips or fewer, labels 2 to 5 words ----------
function trimChips(d: Record<string, unknown>): string[] {
  const chips = isArr(d.chips) ? d.chips.map(obj) : [];
  const changes: string[] = [];
  const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
  let kept = chips.filter((c) => {
    const n = words(String(c.label ?? ""));
    const ok = n >= cfg.chipWords.min && n <= cfg.chipWords.max && isStr(c.prompt);
    if (!ok) changes.push(`removed chip "${c.label}" (${n} words)`);
    return ok;
  });
  if (kept.length > cfg.maxChips) {
    changes.push(`removed ${kept.length - cfg.maxChips} chips over the limit of ${cfg.maxChips}`);
    kept = kept.slice(0, cfg.maxChips);
  }
  d.chips = kept;
  return changes;
}

// ---------- C8: estimates only in K4, K8 or K9 ----------
const ESTIMATE_WORDS = /\b(?:yield|payback|projected|projection|estimated?|scenario|forecast|expected return|potential return|roi)\b/i;
function estimateErrors(b: Block): string[] {
  const d = b.data!;
  if (b.lang === "reid-visual" && ESTIMATE_COMPONENTS.has(String(d.type))) return [];
  if (b.lang === "reid-visual" && (d.type === "follow_up_chips" || d.type === "location_card" || d.type === "plan_chip")) return [];
  const labels = [d.title, d.label, ...(isArr(d.items) ? d.items.map((i) => obj(i).label) : []), ...(isArr(d.dataKeys) ? d.dataKeys : []),
    ...(isArr(d.series) ? d.series.map((s) => obj(s).label) : []), ...(isArr(d.columns) ? d.columns.map((c) => obj(c).label) : [])].filter(isStr) as string[];
  const hits = labels.filter((l) => ESTIMATE_WORDS.test(l.replace(/_/g, " ")));
  return hits.length ? [`estimate shown in ${blockType(b)}: ${hits.join("; ")}`] : [];
}

export interface ComponentPassResult {
  /** Blocks to keep, in order, possibly modified (C6 fields removed, C7 chips trimmed). */
  kept: Block[];
  events: ComponentEvent[];
}

/** C1 and C3 to C8 on one block. Returns the block to keep (possibly modified) or null if dropped. */
export function checkBlock(b: Block, tier: string): { block: Block | null; events: ComponentEvent[] } {
  const events: ComponentEvent[] = [];
  const type = blockType(b);
  const dropped = (id: ComponentEvent["id"], findings: string[]) => {
    events.push({ id, outcome: "dropped", findings, blockType: type });
    return { block: null, events };
  };
  const c1 = schemaErrors(b, tier);
  if (c1.length) return dropped("C1", c1);
  const c3 = missingSourceFields(b);
  if (c3.length) return dropped("C3", [`missing ${c3.join(" and ")}`]);
  if (isChart(b)) {
    const c4 = chartTriggerErrors(b);
    if (c4.length) return dropped("C4", c4);
  }
  const c5 = changeUnitErrors(b);
  if (c5.length) return dropped("C5", c5);
  const c8 = estimateErrors(b);
  if (c8.length) return dropped("C8", c8);
  const d = b.data!;
  const allowed = ALLOWED_FIELDS[String(d.type)];
  if (b.lang === "reid-visual" && allowed) {
    const extra = Object.keys(d).filter((k) => !allowed.includes(k));
    if (extra.length) {
      for (const k of extra) delete d[k];
      events.push({ id: "C6", outcome: "fixed", findings: [`ignored fields: ${extra.join(", ")}`], blockType: type });
    }
  }
  if (b.lang === "reid-visual" && d.type === "follow_up_chips") {
    const changes = trimChips(d);
    if (changes.length) events.push({ id: "C7", outcome: "trimmed", findings: changes, blockType: type });
    if (!(d.chips as unknown[]).length) return { block: null, events };
  }
  return { block: b, events };
}

/**
 * C2 across a reply: at most two components and one chart, one plan chip. Follow-up chips are
 * part 5 of the reply, not part 3, so they do not count. Stateful, so it works block by block
 * while a reply streams.
 */
export class ComponentLimiter {
  private components = 0;
  private charts = 0;
  private planChips = 0;
  admit(b: Block): ComponentEvent | null {
    const type = String(b.data?.type);
    if (b.lang === "reid-visual" && type === "follow_up_chips") return null;
    if (b.lang === "reid-visual" && type === "plan_chip" && this.planChips >= 1)
      return { id: "C2", outcome: "dropped", findings: ["more than one plan chip"], blockType: type };
    if (isChart(b) && this.charts >= cfg.maxCharts)
      return { id: "C2", outcome: "dropped", findings: [`more than ${cfg.maxCharts} chart`], blockType: blockType(b) };
    if (this.components >= cfg.maxComponents)
      return { id: "C2", outcome: "dropped", findings: [`more than ${cfg.maxComponents} components`], blockType: blockType(b) };
    this.components++;
    if (isChart(b)) this.charts++;
    if (type === "plan_chip") this.planChips++;
    return null;
  }
}

/** Run every component check on a finished reply's blocks. A block dropped by C1 does not count towards C2. */
export function checkComponents(blocks: Block[], tier: string): ComponentPassResult {
  const events: ComponentEvent[] = [];
  const kept: Block[] = [];
  const limiter = new ComponentLimiter();
  for (const b of blocks) {
    const r = checkBlock(b, tier);
    events.push(...r.events);
    if (!r.block) continue;
    const over = limiter.admit(r.block);
    if (over) { events.push(over); continue; }
    kept.push(r.block);
  }
  return { kept, events };
}

export function serialiseBlock(b: Block): string {
  return "```" + b.lang + "\n" + (b.data ? JSON.stringify(b.data) : b.raw.trim()) + "\n```";
}
