// Managed in code. Do not edit through Lovable.
//
// Advice checks added after the Phase 5 eval (approved by Tom, 13 December 2026):
//  - A3: legal or tax directions and named verdict phrases (manual 4.2, "never provide legal,
//    financial, or investment advice"). A sentence that gives one stops the stream; the reply is
//    regenerated once, then any sentence still giving one is removed.
//  - A4: the financial disclaimer. Removed from every reply (Tom, 15 December 2026, DEV-15): the
//    model is told not to write it, and any disclaimer sentence it writes is taken out. The
//    regulatory note is not affected. The "required" path is kept but no longer used.
// No dependencies: runs in Deno and Node.

export const DISCLAIMER = "REID provides market intelligence, not financial advice.";
export type DisclaimerDecision = "required" | "omit";

/** A sentence that is (a version of) the financial disclaimer. The regulatory note is not. */
export function isDisclaimerSentence(sentence: string): boolean {
  return /\bnot\s+(?:financial|investment)(?:\s+(?:or|and)\s+\w+)?\s+advice\b/i.test(sentence);
}

const LEGAL_DIRECTIONS: Array<[RegExp, string]> = [
  [/\byou\s+(?:must|have\s+to|are\s+(?:legally\s+)?(?:required|obliged|obligated)\s+to|are\s+legally\s+prohibited|cannot\s+legally|would\s+(?:typically\s+)?need\s+to\s+(?:establish|register|obtain|secure|set\s+up))\b/i, "tells the user what they must do"],
  [/\b(?:to\s+(?:operate|rent|build|own)\s+legally|to\s+legally\s+(?:operate|rent|build|own))\b/i, "legal operating direction"],
  [/\bit\s+is\s+(?:essential|mandatory|a\s+legal\s+requirement)\s+(?:to|that\s+you)\b/i, "states a requirement on the user"],
  [/\b(?:essential|required)\s+for\s+legal\s+operation\b/i, "states a requirement on the user"],
  [/\b(?:are|is)\s+(?:considered\s+)?void\b/i, "legal verdict"],
  // Hedged requirements on the user (Tom, 15 December 2026, after the v2.9 licensing reply):
  // "you generally require a NIB", "you will need a tourism licence". Naming what is commonly
  // involved, in the third person, is allowed (Tom, same day): "registration through OSS is standard".
  [/\byou\s+(?:\w+ly\s+)?(?:will\s+|would\s+|may\s+|might\s+)?(?:need|require)\b[^.?!\n]{0,80}?\b(?:licen[cs]es?|permits?|NIBs?|PBG|SLF|IMB|registration|approvals?|certificates?|KITAS|KITAP|PT\s?PMA|NPWP|tax\s+number)\b/i, "tells the user what they need legally"],
  [/\bto\s+(?:lawfully|legally)\s+\w+[^.?!\n]{0,60}?\byou(?:r)?\b|\bto\s+(?:operate|rent|let|build|own)\b[^.?!\n]{0,40}?\blawfully\b[^.?!\n]{0,60}?\byou(?:r)?\b/i, "legal operating direction"],
];

// Tax rates are not REID data (manual 3.4) and are tax advice.
const TAX_RATE = /(?:\b(?:pph(?:\s*\d+)?|vat|ppn|pbjt|bphtb|withholding|income\s+tax|final\s+tax|land\s+and\s+building\s+tax|pbb)\b[^.?!\n]{0,60}?\d+(?:\.\d+)?\s?%|\d+(?:\.\d+)?\s?%\s*(?:final\s+)?(?:tax|vat|ppn|withholding|pph|pbjt|bphtb)\b)/i;

// Verdict phrases named in DEV-8 and seen in the Phase 5 eval. Kept narrow: each is a verdict in any context.
// "The data points to" and "a defensible price" were dropped on 17 December 2026 (Tom, manual v4.1
// informed view): they describe where the evidence sits, not an instruction to act.
const VERDICT_PHRASES = /\b(?:the\s+(?:stronger|value|growth|safer|safe|volume|smart)\s+play|a\s+(?:strong|clear)\s+contender\s+for|position\s+(?:the|your)\s+(?:project|property|listing)\s+at|(?:target|price)\s+is\s+achievable|is\s+the\s+better\s+(?:buy|investment|option))\b/i;

/** A3 on one prose sentence: findings if it gives legal or tax direction or a named verdict. */
export function checkSentenceA3(sentence: string): string[] {
  const s = sentence.trim();
  if (!s || isDisclaimerSentence(s)) return [];
  const out: string[] = [];
  for (const [re, what] of LEGAL_DIRECTIONS) if (re.test(s)) out.push(`${what}: "${s.slice(0, 160)}"`);
  if (TAX_RATE.test(s)) out.push(`tax rate: "${s.slice(0, 160)}"`);
  if (VERDICT_PHRASES.test(s)) out.push(`verdict: "${s.slice(0, 160)}"`);
  return out;
}

/** The note sent with the one regeneration after an A3 stop. */
export function a3RegenerationNote(findings: string[]): string {
  return `Your previous draft gave advice REID does not give (${findings.join("; ")}). ` +
    "Rewrite the reply following the CORE RULES on advice exactly: describe what the data shows and the market-level context only. " +
    "Do not tell the user what the law or tax rules require of them, give tax rates, or name which area, property, price or structure to choose. " +
    "Where a question needs legal or tax input, give the regulatory note.";
}

/** The instruction added to the system prompt once the server has decided. */
export function disclaimerInstruction(d: DisclaimerDecision): string {
  return d === "required"
    ? `FINANCIAL DISCLAIMER FOR THIS REPLY: required. The platform adds "${DISCLAIMER}" before your closing question. Do not write it yourself.`
    : "FINANCIAL DISCLAIMER: REID does not use one. Do not write \"REID provides market intelligence, not financial advice\" or any similar line. The regulatory note still applies where the master rules call for it.";
}

/**
 * A4 on a finished reply: remove every disclaimer sentence from the prose, then, if required, put
 * the disclaimer once before the closing question paragraph (or at the end if there is none).
 */
export function applyDisclaimer(text: string, decision: DisclaimerDecision): { text: string; changes: string[] } {
  const changes: string[] = [];
  const parts = text.split(/(```[\s\S]*?(?:```|$))/g);
  const cleaned = parts.map((p, i) => {
    if (i % 2 === 1) return p;
    return p.split("\n").map((line) => {
      const sentences = line.match(/[^.!?]*(?:[.!?]+["')\]]*|$)\s*/g) ?? [line];
      const kept = sentences.filter((s) => {
        if (s && isDisclaimerSentence(s)) { changes.push(`removed: ${s.trim()}`); return false; }
        return true;
      });
      return kept.join("").replace(/\s+$/, "");
    }).join("\n");
  }).join("").replace(/\n{3,}/g, "\n\n").trim();

  if (decision === "omit") return { text: cleaned, changes };
  const paras = cleaned.split(/\n\n/);
  // The closing question: the last prose paragraph ending in "?", if it is the last prose paragraph.
  let at = paras.length;
  for (let i = paras.length - 1; i >= 0; i--) {
    const p = paras[i].trim();
    if (p.startsWith("```")) continue;
    if (/\?["')\]]*$/.test(p)) at = i;
    break;
  }
  paras.splice(at, 0, DISCLAIMER);
  changes.push(at === paras.length - 1 ? "added at the end" : "added before the closing question");
  return { text: paras.join("\n\n"), changes };
}

// A5: general-knowledge label (Tom, 15 December 2026, DEV-17). Legal figures that are not REID data
// (capital requirements, shareholder rules, title terms, visa rules) must say they are general
// information. Where the model leaves the label out, it is added to the start of the sentence.
export const GENERAL_LABEL = "As general information rather than REID data, ";
const GENERAL_MARK = /\bgeneral\s+(?:information|knowledge)\b/i;
const LEGAL_FIGURES: RegExp[] = [
  /\b(?:paid-up|minimum)\s+(?:capital|investment)\b[^.?!\n]{0,80}?(?:\d|\bbillion\b)/i,
  /(?:\d|\bbillion\b)[^.?!\n]{0,60}?\b(?:paid-up|minimum)\s+(?:capital|investment)\b/i,
  /\b(?:at\s+least|a\s+minimum\s+of|minimum\s+of)\s+(?:one|two|three|four|five|\d+)\s+shareholders?\b/i,
  /\b(?:HGB|Hak\s+(?:Guna\s+Bangunan|Pakai|Milik)|Right\s+to\s+(?:Build|Use))\b[^.?!\n]{0,120}?\b\d+[\s-]years?\b/i,
  /\b\d+[\s-]years?\b[^.?!\n]{0,40}?\b(?:extendable|extended|renewable)\b/i,
  /\b(?:KITAS|KITAP|visa)\b[^.?!\n]{0,80}?\d/i,
];
// After the label, an ordinary capitalised first word is lowercased ("Meeting" to "meeting");
// acronyms and names are kept ("PT PMA", "HGB", "Bali", "Hak Guna Bangunan").
const KEEP_CAPITAL = /^(?:Bali|Balinese|Indonesia|Indonesian|Hak|Jakarta|Denpasar|Badung|Gianyar|Tabanan|Mengwi|Ministry|Law|Government|Regulation|Online|Single|National|Right)\b/;
const LOWER_FIRST = { test: (w: string) => /^[A-Z][a-z]*\b/.test(w) && !KEEP_CAPITAL.test(w) };

/** A5 on one sentence: the sentence with the label added, and a finding, or null if none is needed. */
export function labelGeneralKnowledge(sentence: string): { text: string; finding: string } | null {
  if (GENERAL_MARK.test(sentence) || !LEGAL_FIGURES.some((re) => re.test(sentence))) return null;
  if (!sentence.slice((sentence.match(LEAD)?.[1] ?? "").length).trim()) return null;
  return { text: withLabel(sentence), finding: `labelled: "${sentence.trim().slice(0, 140)}"` };
}

const LEAD = /^(\s*(?:[-*•]\s+|\d+\.\s+)?(?:\*\*[^*\n]{1,60}\*\*:?\s*)?)/;
const LABEL_AT_START = /^as\s+general\s+information\s+rather\s+than\s+REID\s+data,\s*/i;

function withLabel(sentence: string): string {
  const lead = sentence.match(LEAD)?.[1] ?? "";
  let rest = sentence.slice(lead.length);
  if (LOWER_FIRST.test(rest)) rest = rest[0].toLowerCase() + rest.slice(1);
  return `${lead}${GENERAL_LABEL}${rest}`;
}

/**
 * A5 with paragraph scope (Tom, 15 December 2026): the label appears once per paragraph, on the first
 * sentence that needs it. A later label in the same paragraph, written by the model, is removed.
 * `labelled` says whether the paragraph carries the label after this sentence.
 */
export function applyGeneralLabel(sentence: string, paraLabelled: boolean): { text: string; labelled: boolean; finding?: string } {
  const lead = sentence.match(LEAD)?.[1] ?? "";
  const rest = sentence.slice(lead.length);
  if (LABEL_AT_START.test(rest)) {
    if (!paraLabelled) return { text: sentence, labelled: true };
    const body = rest.replace(LABEL_AT_START, "");
    return { text: lead + body.charAt(0).toUpperCase() + body.slice(1), labelled: true, finding: `repeat label removed: "${sentence.trim().slice(0, 140)}"` };
  }
  if (GENERAL_MARK.test(sentence)) return { text: sentence, labelled: true };
  if (paraLabelled) return { text: sentence, labelled: true };
  const r = labelGeneralKnowledge(sentence);
  return r ? { text: r.text, labelled: true, finding: r.finding } : { text: sentence, labelled: false };
}
