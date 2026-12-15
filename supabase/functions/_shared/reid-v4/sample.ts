// Managed in code. Do not edit through Lovable.
//
// Sample confidence for one named location (Tom, 15 December 2026; config/checks.json minSample).
// Fewer than `lowConfidence` records: give the location's own figures with the sample size, then the
// REID region's figures as context. Fewer than `drop` records: no location figure; the region's
// figures instead. The code decides this from the query rows, not the model, and runs the regional
// query itself by rewriting the location filter in the model's SQL. Where config/neighbours.json lists
// neighbours for the location, it also runs the query for the location and its neighbours together
// and gives that combined figure before the region's (Tom, 15 December 2026).

import { PROMPT_DATA } from "./prompts.generated.ts";
import { namedNeighbourhoods } from "./checks/data.ts";

type Row = Record<string, unknown>;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

/**
 * Records behind one row. Sales: n (listings). Rentals: properties per month (total_properties is
 * summed across months, so it is divided by months_covered). Null when the row carries no count.
 */
export function rowSample(r: Row): number | null {
  const total = num(r.total_properties);
  const months = num(r.months_covered);
  if (total !== null) return months && months > 0 ? Math.round(total / months) : total;
  for (const k of ["n", "sample_size", "listings", "count"]) {
    const v = num(r[k]);
    if (v !== null) return v;
  }
  return null;
}

/** Smallest sample across the rows: the figure the reply can be least sure of. */
export function smallestSample(rows: Row[]): number | null {
  const s = rows.map(rowSample).filter((v): v is number => v !== null);
  return s.length ? Math.min(...s) : null;
}

export type Band = "normal" | "low" | "drop";
export function band(n: number): Band {
  const t = PROMPT_DATA.checks.minSample;
  return n < t.drop ? "drop" : n < t.lowConfidence ? "low" : "normal";
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Replace every filter on `location` for `name` with `replacement(alias)`, where alias is the table
 * prefix ("" or "r."). Handles =, LIKE and ILIKE, with or without % and LOWER(). Returns null if
 * nothing was replaced or the name is still in the query afterwards (an unhandled filter shape).
 */
export function rewriteLocationFilter(sql: string, name: string, replacement: (alias: string) => string): string | null {
  const n = esc(name).replace(/ /g, "[\\s-]?");
  const value = `'%?${n}%?'`;
  const plain = new RegExp(`\\b((?:\\w+\\.)?)location\\s*(?:=|I?LIKE)\\s*${value}`, "gi");
  const lower = new RegExp(`(?:LOWER|UPPER)\\(\\s*((?:\\w+\\.)?)location\\s*\\)\\s*(?:=|I?LIKE)\\s*${value}`, "gi");
  let count = 0;
  const out = sql
    .replace(lower, (_m, alias: string) => { count++; return replacement(alias); })
    .replace(plain, (_m, alias: string) => { count++; return replacement(alias); });
  if (!count || new RegExp(n, "i").test(out)) return null;
  return out;
}

export type SamplePlan = {
  location: string;
  region: string;
  sample: number;
  band: Exclude<Band, "normal">;
  regionSql: string;
  /** The location and its neighbours, in that order, and the query over all of them; absent without neighbours. */
  group?: string[];
  groupSql?: string;
};

const sqlText = (s: string) => s.replace(/'/g, "''");
/** "A, B and C" */
export const listNames = (names: string[]) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/**
 * Decide whether this reply needs regional context. Only when the question names exactly one REID
 * neighbourhood with a known region, the rows carry a count, and that count is below the
 * low-confidence threshold. Null otherwise (comparisons, regions, no count, filter not rewritable).
 */
export function planSample(userMessage: string, rows: Row[], sql: string): SamplePlan | null {
  const named = namedNeighbourhoods(userMessage).filter((l) => !/^(other|non bali)$/i.test(l.region));
  if (named.length !== 1) return null;
  // No rows at all: the query matched no records for this location, so the sample is zero.
  const n = rows.length ? smallestSample(rows) : 0;
  if (n === null) return null;
  const b = band(n);
  if (b === "normal") return null;
  const { name, region } = named[0];
  const regionSql = rewriteLocationFilter(sql, name, (alias) => `${alias}region = '${sqlText(region)}'`);
  if (!regionSql) return null;
  const plan: SamplePlan = { location: name, region, sample: n, band: b, regionSql };
  const neighbours = (PROMPT_DATA.neighbours as Record<string, readonly string[]>)[name] ?? [];
  if (neighbours.length) {
    const group = [name, ...neighbours];
    // Rewritten through a placeholder: the group filter names the location itself, which the rewrite's own check would reject.
    const marked = rewriteLocationFilter(sql, name, (alias) => `\u0000${alias}\u0000`);
    const groupSql = marked?.replace(/\u0000([^\u0000]*)\u0000/g, (_m, alias: string) => `(${group.map((g) => `${alias}location ILIKE '%${sqlText(g)}%'`).join(" OR ")})`);
    if (groupSql) Object.assign(plan, { group, groupSql });
  }
  return plan;
}

/** The labelled blocks the model sees, and the instruction for this sample. */
export function sampleBlocks(plan: SamplePlan, locationRows: Row[], regionRows: Row[], groupRows: Row[] = []): string {
  const { location, region, sample } = plan;
  const groupName = plan.group && groupRows.length ? listNames(plan.group) : "";
  const context = groupName
    ? `the combined figures for ${groupName} below, labelled "${groupName} combined" (a blend of neighbouring locations, not a ${location} figure), then the ${region} figures, each labelled ${region}`
    : `the ${region} figures below, each labelled ${region}`;
  const head = plan.band === "low"
    ? `[SAMPLE CHECK]: the smallest ${location} figure rests on ${sample} records, below ${PROMPT_DATA.checks.minSample.lowConfidence}. Give the ${location} figures, say how many records they rest on and that confidence is lower, then give ${context}, as context.`
    : sample === 0
    ? `[SAMPLE CHECK]: REID holds no ${location} records that match this query. Do not give ${location} figures. Say there isn't enough ${location} data for a reliable read, then give ${context}.`
    : `[SAMPLE CHECK]: the smallest ${location} figure rests on ${sample} records, below ${PROMPT_DATA.checks.minSample.drop}. Do not give ${location} figures. Say there isn't enough ${location} data for a reliable read, then give ${context}.`;
  // Below the drop threshold the location rows are withheld, so they cannot be quoted.
  return [
    head,
    plan.band === "low" ? `[REID VERIFIED DATA: ${location}, ${sample} records at the smallest cut]:\n${JSON.stringify(locationRows, null, 2)}` : "",
    groupName ? `[REID VERIFIED DATA: ${groupName} combined, neighbouring locations, same query]:\n${JSON.stringify(groupRows, null, 2)}` : "",
    `[REID VERIFIED DATA: ${region} region, regional context, same query]:\n${JSON.stringify(regionRows, null, 2)}`,
  ].filter(Boolean).join("\n\n");
}

/**
 * Locations in the "Other" region (outside REID's core regions, for example Munduk or Amed) have too
 * little data for a reliable read: no figures, and the user is pointed to the REID data team
 * (Tom, 15 December 2026). Empty when no Other-region location is asked about.
 */
export function coverageNote(userMessage: string): string {
  const named = namedNeighbourhoods(userMessage);
  const other = named.filter((l) => /^other$/i.test(l.region));
  if (!other.length) return "";
  const rest = named.filter((l) => !/^other$/i.test(l.region)).map((l) => l.name);
  const names = other.map((l) => l.name).join(" and ");
  return `COVERAGE CHECK: ${names} ${other.length > 1 ? "are" : "is"} outside REID's core regions, where REID's data is too limited for a reliable read. Do not give figures for ${names}, and do not substitute figures from another location or region. Say so plainly in one or two sentences, then offer the REID data team for anything specific on ${names}.${rest.length ? ` Answer for ${rest.join(" and ")} as normal.` : ""}`;
}
