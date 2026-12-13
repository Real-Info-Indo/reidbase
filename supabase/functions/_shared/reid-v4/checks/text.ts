// Managed in code. Do not edit through Lovable.
// Deterministic text checks on a finished REID AI reply: L1 to L9, A1, A2.
// Check IDs, sources and actions are defined in rules/response-rules.json
// (generated from docs/reid/response-makeup-brief.md Section 7).
//
// Detection only. The mechanical fixes the brief allows (L1, L2, L5, L7) are in fixes.ts.
//
// Plain TypeScript with no dependencies, so the same module runs in Node
// (eval harness, vitest) and in Deno (edge functions).

export type CheckResult = {
  id: string;
  pass: boolean;
  /** What was found, for the report and the check log. */
  findings: string[];
};

/** Remove fenced code blocks (chart JSON, future reid-visual blocks): they are not prose. */
export function stripFencedBlocks(text: string): string {
  return text.replace(/```[\s\S]*?(```|$)/g, "");
}

function matchesAll(text: string, re: RegExp): string[] {
  const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
  const out: string[] = [];
  for (const m of text.matchAll(new RegExp(re.source, flags))) out.push(m[0]);
  return out;
}

function result(id: string, findings: string[]): CheckResult {
  return { id, pass: findings.length === 0, findings };
}

/** Short excerpt around a match, for readable findings. */
function around(text: string, index: number, len: number, pad = 40): string {
  const start = Math.max(0, index - pad);
  const end = Math.min(text.length, index + len + pad);
  return (start > 0 ? "..." : "") + text.slice(start, end).replace(/\s+/g, " ").trim() + (end < text.length ? "..." : "");
}

function excerpts(text: string, re: RegExp): string[] {
  const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
  const out: string[] = [];
  for (const m of text.matchAll(new RegExp(re.source, flags))) out.push(around(text, m.index ?? 0, m[0].length));
  return out;
}

// ---- L1: no em dashes (manual 4.2) ----
export function checkL1(reply: string): CheckResult {
  return result("L1", excerpts(reply, /\u2014/));
}

// ---- L2: no emojis (manual 4.2) ----
export function checkL2(reply: string): CheckResult {
  return result("L2", matchesAll(reply, /\p{Extended_Pictographic}/u));
}

// ---- L3: zero change written as "flat", never "0%" (manual 4.2) ----
export function checkL3(reply: string): CheckResult {
  const prose = stripFencedBlocks(reply);
  return result("L3", excerpts(prose, /(?<![\d.,$])0(?:\.0+)?\s?(?:%|percent\b|percentage points?\b|pp\b)/i));
}

// ---- L4: rate-metric changes in percentage points (manual 4.2). Heuristic: log only. ----
// Flags "occupancy rose 5%" style phrasing: a rate metric, a change verb, then a bare percent.
// "rose to 55%" (a level, not a change) is not flagged.
const RATE_METRIC = String.raw`(?:occupancy|yield|yields|share|shares|proportion)`;
const CHANGE_VERB = String.raw`(?:rose|rise|risen|rising|fell|fall|fallen|falling|increased|increase|decreased|decrease|grew|grown|declined|decline|dropped|drop|climbed|up|down|gained|lost|slipped|improved)`;
const L4_RE = new RegExp(
  String.raw`\b${RATE_METRIC}\b[^.\n]{0,80}?\b${CHANGE_VERB}\s+(?:by\s+)?(?:about\s+|around\s+|roughly\s+)?\d+(?:\.\d+)?\s?(?:%|percent\b)`,
  "i",
);
export function checkL4(reply: string): CheckResult {
  return result("L4", excerpts(stripFencedBlocks(reply), L4_RE));
}

// ---- L5: no URLs, email addresses or WhatsApp links (manual 4.10) ----
const L5_PATTERNS: RegExp[] = [
  /\bhttps?:\/\/\S+/i,
  /\bwww\.[a-z0-9-]+\.[a-z]{2,}\S*/i,
  /\bwa\.me\/\S*/i,
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  /(?:\+62|\b0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}/,
  /\b[a-z0-9-]+\.(?:com|id|io|net|org|co)\b(?:\/\S*)?/i,
];
export function checkL5(reply: string): CheckResult {
  const found = new Set<string>();
  for (const re of L5_PATTERNS) for (const m of matchesAll(reply, re)) found.add(m);
  return result("L5", [...found]);
}

// ---- L6: no banned filler phrases (manual 2.8, 2.9, 4.9) ----
export const BANNED_FILLER = [
  "based on the data",
  "it is worth noting",
  "it's worth noting",
  "worth noting that",
  "interestingly",
  "as you can see",
  "please note that",
  "it goes without saying",
  "it could be argued",
  "some might suggest",
  "it may suggest",
  // Generic AI openers (manual 2.9): checked at the start of the reply only.
];
const GENERIC_OPENERS = /^\s*(?:great question|good question|certainly[!,.]|absolutely[!,.]|sure[!,.]|of course[!,.]|i'd be happy to|i would be happy to|hello|hi there)/i;
export function checkL6(reply: string): CheckResult {
  const prose = stripFencedBlocks(reply);
  const findings: string[] = [];
  for (const phrase of BANNED_FILLER) {
    const re = new RegExp(String.raw`\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\b`, "i");
    findings.push(...excerpts(prose, re));
  }
  const opener = prose.match(GENERIC_OPENERS);
  if (opener) findings.push(`opener: ${opener[0].trim()}`);
  return result("L6", findings);
}

// ---- L7: British spelling for the manual 2.7 word list ----
// realise, prioritise, optimise, analyse, modelling, behaviour, licence (noun)
const L7_RE = /\b(?:reali[z]\w*|prioriti[z]\w*|optimi[z]\w*|analy[z](?:e|es|ed|ing)\b|modeling|modeled|behavior\w*)/i;
// "license" is the British verb, so only flag it in noun position.
const L7_LICENSE_NOUN = /\b(?:a|an|the|your|their|business|operating|rental|trading|tourism)\s+license\b|\blicense\s+(?:fee|holder|number|requirement|requirements)\b/i;
export function checkL7(reply: string): CheckResult {
  const prose = stripFencedBlocks(reply);
  return result("L7", [...matchesAll(prose, L7_RE), ...matchesAll(prose, L7_LICENSE_NOUN)]);
}

// ---- L8: no qualitative asset labels unless in the RAG (manual 4.2). Log only. ----
// Flags the label used as an adjective on an asset or place. "The freehold premium" (a price gap) is not flagged.
const L8_RE = /\b(?:prime|luxury|premium|budget|entry-level)\s+(?:villas?|propert(?:y|ies)|apartments?|locations?|areas?|segments?|stock|products?|homes?|assets?|real estate|end|positioning|neighbourhoods?)\b/i;
export function checkL8(reply: string): CheckResult {
  return result("L8", excerpts(stripFencedBlocks(reply), L8_RE));
}

// ---- L9: no internal source names, file names or column names (manual 4.1, 4.3). Hard fail. ----
export const INTERNAL_NAMES = [
  "reid_properties", "reid_rentals", "user_entitlements", "execute_readonly_query",
  "contract_type", "property_type", "land_size_sqm", "build_size_sqm", "price_idr", "price_usd",
  "price_per_sqm_usd", "price_per_year_usd", "sold_date", "scrape_date", "days_listed", "off_plan",
  "rate_usd", "monthly_usd", "total_usd", "uqid",
];
// "RAG" and "SQL" are matched case-sensitively ("rag" is an ordinary word); the rest are not.
const L9_ACRONYMS = /\b(?:RAG|SQL)\b/;
const L9_PHRASES = /\b(?:knowledge base|intelligence report|REID verified data|system prompt|query results?|the query returned|rag-content|global-rules|database schema)\b/i;
const L9_FILES = /\b[\w-]+\.(?:ts|tsx|js|json|csv|xlsx|sql|md|pdf)\b/i;
const L9_SNAKE = /\b[a-z]+(?:_[a-z0-9]+)+\b/;
export function checkL9(reply: string): CheckResult {
  const prose = stripFencedBlocks(reply);
  const found = new Set<string>();
  for (const name of INTERNAL_NAMES) if (new RegExp(String.raw`\b${name}\b`, "i").test(prose)) found.add(name);
  for (const m of matchesAll(prose, L9_ACRONYMS)) found.add(m);
  for (const m of matchesAll(prose, L9_PHRASES)) found.add(m);
  for (const m of matchesAll(prose, L9_FILES)) found.add(m);
  for (const m of matchesAll(prose, L9_SNAKE)) found.add(m);
  return result("L9", [...found]);
}

// ---- A1 and A2: the closing (manual 4.9) ----
const DISCLAIMER = /REID provides market intelligence, not financial advice\.?/i;
const REGULATORY_CLOSE = /REID recommends seeking professional legal and property advice for all property-related transactions\.?/i;

/** The last paragraph of prose, ignoring the fixed disclaimer and regulatory lines. */
export function closingParagraph(reply: string): string {
  const paras = stripFencedBlocks(reply)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^[-*_]{3,}$/.test(p));
  for (let i = paras.length - 1; i >= 0; i--) {
    const p = paras[i].replace(DISCLAIMER, "").replace(REGULATORY_CLOSE, "").replace(/[*_]/g, "").trim();
    if (p) return p;
  }
  return "";
}

const NEXT_STEP = /\b(?:would you like|shall i|should i|do you want|want me to|i can (?:also )?(?:break|pull|compare|run|show|look|walk|map|chart)|happy to (?:break|pull|compare|run|show)|next,? (?:i|we) can|if you share|share (?:the|your)|send (?:me )?(?:the|your))\b/i;

export function checkA1(reply: string): CheckResult {
  const last = closingParagraph(reply);
  if (!last) return result("A1", ["empty reply"]);
  const endsWithQuestion = /\?\s*$/.test(last) || /\?["')\]]?\s*$/.test(last);
  const hasNextStep = NEXT_STEP.test(last);
  return result("A1", endsWithQuestion || hasNextStep ? [] : [`closing: ${last.slice(-160)}`]);
}

const GENERIC_CLOSERS = /\b(?:let me know if|feel free to|don't hesitate to|do not hesitate to|hope this helps|if you have any (?:other |further |more )?questions|happy to help with anything else)\b/i;
export function checkA2(reply: string): CheckResult {
  return result("A2", excerpts(stripFencedBlocks(reply), GENERIC_CLOSERS));
}

export const TEXT_CHECKS: Record<string, (reply: string) => CheckResult> = {
  L1: checkL1, L2: checkL2, L3: checkL3, L4: checkL4, L5: checkL5, L6: checkL6,
  L7: checkL7, L8: checkL8, L9: checkL9, A1: checkA1, A2: checkA2,
};

export function runTextChecks(reply: string): CheckResult[] {
  return Object.values(TEXT_CHECKS).map((fn) => fn(reply));
}
