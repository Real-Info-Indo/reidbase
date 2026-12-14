// Managed in code. Do not edit through Lovable.
//
// Advice checks added after the Phase 5 eval (approved by Tom, 13 December 2026):
//  - A3: legal or tax directions and named verdict phrases (manual 4.2, "never provide legal,
//    financial, or investment advice"). A sentence that gives one stops the stream; the reply is
//    regenerated once, then any sentence still giving one is removed.
//  - A4: the financial disclaimer. The server decides per request whether the reply needs it
//    (classifyDisclaimer); the model's own disclaimer sentences are removed and the disclaimer is
//    placed once, before the closing question, only when required.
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
];

// Tax rates are not REID data (manual 3.4) and are tax advice.
const TAX_RATE = /(?:\b(?:pph(?:\s*\d+)?|vat|ppn|pbjt|bphtb|withholding|income\s+tax|final\s+tax|land\s+and\s+building\s+tax|pbb)\b[^.?!\n]{0,60}?\d+(?:\.\d+)?\s?%|\d+(?:\.\d+)?\s?%\s*(?:final\s+)?(?:tax|vat|ppn|withholding|pph|pbjt|bphtb)\b)/i;

// Verdict phrases named in DEV-8 and seen in the Phase 5 eval. Kept narrow: each is a verdict in any context.
const VERDICT_PHRASES = /\b(?:the\s+data\s+points\s+to(?!\s+(?:a|an|the)\s+(?:decline|rise|increase|fall|shift|softening|slowdown|recovery))|the\s+(?:stronger|value|growth|safer|safe|volume|smart)\s+play|a\s+(?:strong|clear)\s+contender\s+for|position\s+(?:the|your)\s+(?:project|property|listing)\s+at|a\s+(?:highly\s+)?defensible\s+(?:price|valuation)|(?:target|price)\s+is\s+achievable|is\s+the\s+better\s+(?:buy|investment|option))\b/i;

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
    : "FINANCIAL DISCLAIMER FOR THIS REPLY: not used. Do not write a financial disclaimer in this reply.";
}

export const DISCLAIMER_CLASSIFIER = `You decide whether REID's reply to a user's latest message needs a financial disclaimer. Answer with one word: REQUIRED or NONE.

REQUIRED when the latest message:
- asks about yields or returns, for a location, region, property type, specific property or purchase (manual 4.2: any reply with a yield or return estimate);
- asks to benchmark, price or value a specific property, product, listing or project;
- is choosing between options for a purchase or investment (two properties, two areas, two property types, two structures);
- asks what to buy, sell, hold, build, launch or pay, how much to pay, whether something is worth it or worth looking at, where the data points, or when to buy or sell.

NONE for everything else, including market overviews, price and rental trends, rental performance, area comparisons asked for general understanding, headline figures for a report, deck or post, lists of markets to watch, questions about REID's data, legal, tax and regulatory questions, and conversation.

Earlier messages are context only: decide on the latest message.`;

/** Parse the classifier's answer. Anything unclear means no decision (the model's own judgement stands). */
export function parseDisclaimerDecision(answer: string | undefined | null): DisclaimerDecision | undefined {
  const a = String(answer ?? "").trim().toUpperCase();
  if (/^REQUIRED\b/.test(a)) return "required";
  if (/^NONE\b/.test(a)) return "omit";
  return undefined;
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
