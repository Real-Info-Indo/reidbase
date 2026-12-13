// Managed in code. Do not edit through Lovable.
//
// Mechanical fixes the Response Make-up Brief allows on prose (Section 7): L1, L2, L5, L7.
// Each fix changes form only, never meaning, and reports what it changed so it can be logged.
// Fenced blocks (charts, reid-visual) are left alone: component fixes are in components.ts.
// No dependencies: runs in Deno and Node.

export interface FixResult {
  text: string;
  /** One entry per check that changed something, with what was changed. */
  applied: Array<{ id: "L1" | "L2" | "L5" | "L7"; changes: string[] }>;
}

/** Apply fn to the prose only, leaving ```fenced``` blocks untouched. */
function onProse(text: string, fn: (prose: string) => string): string {
  const parts = text.split(/(```[\s\S]*?(?:```|$))/g);
  return parts.map((p, i) => (i % 2 === 1 ? p : fn(p))).join("");
}

// ---- L1: em and en dashes ----
export function fixL1(text: string): { text: string; changes: string[] } {
  const changes: string[] = [];
  const out = onProse(text, (p) =>
    p
      // Number ranges: "2–3 bedrooms" -> "2 to 3 bedrooms"
      .replace(/(\d)\s*[–—]\s*(\d)/g, (m, a, b) => { changes.push(m); return `${a} to ${b}`; })
      // Spaced dash between clauses: "steady — but" -> "steady, but"
      .replace(/\s+[–—]\s+/g, (m) => { changes.push(m.trim()); return ", "; })
      // Unspaced dash between words: "data—and" -> "data, and"
      .replace(/(\w)[–—](\w)/g, (m, a, b) => { changes.push(m); return `${a}, ${b}`; })
      // Anything left (line start, before punctuation)
      .replace(/[–—]/g, (m) => { changes.push(m); return "-"; }),
  );
  return { text: out, changes };
}

// ---- L2: emojis ----
const EMOJI = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍(?:\p{Extended_Pictographic}))*️?/gu;
export function fixL2(text: string): { text: string; changes: string[] } {
  const changes: string[] = [];
  const out = onProse(text, (p) =>
    p.replace(EMOJI, (m) => { changes.push(m); return ""; }).replace(/[ \t]{2,}/g, " ").replace(/ +([.,;:!?])/g, "$1"),
  );
  return { text: out, changes };
}

// ---- L5: URLs, email addresses, WhatsApp links and phone numbers ----
// The whole sentence carrying the contact detail is removed, so no "contact us at ." fragment
// is left. Bare domain names (for example a booking platform named as a fact) are not removed:
// check L5 still logs them for review.
const CONTACT = [
  /\bhttps?:\/\/\S+/i,
  /\bwww\.[a-z0-9-]+\.[a-z]{2,}\S*/i,
  /\bwa\.me\/\S*/i,
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  /(?:\+62|\b0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}/,
];
const hasContact = (s: string) => CONTACT.some((re) => re.test(s));

/** Split a paragraph into sentences, keeping the trailing space with each. */
export function splitSentences(paragraph: string): string[] {
  // A sentence ends at . ! or ? followed by whitespace or the end, so "52.4%", "realinfo.id"
  // and "e.g." mid-sentence do not split it.
  const out = paragraph.match(/(?:[^.!?]|[.!?]+(?!["')\]]*(?:\s|$)))+(?:[.!?]+["')\]]*)?\s*|[.!?]+\s*/g) ?? [];
  return out.length ? out : [paragraph];
}

export function fixL5(text: string): { text: string; changes: string[] } {
  const changes: string[] = [];
  const out = onProse(text, (p) =>
    p
      .split(/(\n)/)
      .map((line) => {
        if (!hasContact(line)) return line;
        const kept = splitSentences(line).filter((s) => {
          if (hasContact(s)) { changes.push(s.trim()); return false; }
          return true;
        });
        return kept.join("").trimEnd();
      })
      .join("")
      .replace(/\n{3,}/g, "\n\n"),
  );
  return { text: out, changes };
}

// ---- L7: British spelling for the manual 2.7 word list ----
const SPELLING: Array<[RegExp, (m: string) => string]> = [
  [/\b(reali|prioriti|optimi)z(e|es|ed|ing|ation|ations)\b/gi, (m) => m.replace(/z/, "s").replace(/Z/, "S")],
  [/\banalyz(e|es|ed|ing)\b/gi, (m) => m.replace(/z/, "s").replace(/Z/, "S")],
  [/\bmodel(ing|ed|er|ers)\b/gi, (m) => m.replace(/el(ing|ed|er|ers)$/i, (x) => "ell" + x.slice(2))],
  [/\bbehavior(s|al|ally)?\b/gi, (m) => m.replace(/or/i, (x) => (x === "OR" ? "OUR" : "our"))],
  // "license" is the British verb; only the noun becomes "licence".
  [/\b(a|an|the|your|their|business|operating|rental|trading|tourism)\s+license\b/gi, (m) => m.replace(/license$/i, "licence")],
  [/\blicense(\s+(?:fee|holder|number|requirement|requirements))\b/gi, (m) => m.replace(/^license/i, "licence")],
];
export function fixL7(text: string): { text: string; changes: string[] } {
  const changes: string[] = [];
  const out = onProse(text, (p) => {
    let s = p;
    for (const [re, to] of SPELLING) s = s.replace(re, (m) => { const r = to(m); if (r !== m) changes.push(`${m} -> ${r}`); return r; });
    return s;
  });
  return { text: out, changes };
}

/** Apply all four prose fixes in a fixed order. */
export function applyProseFixes(text: string): FixResult {
  const applied: FixResult["applied"] = [];
  let t = text;
  for (const [id, fn] of [["L1", fixL1], ["L2", fixL2], ["L5", fixL5], ["L7", fixL7]] as const) {
    const r = fn(t);
    if (r.changes.length) applied.push({ id, changes: r.changes });
    t = r.text;
  }
  return { text: t, applied };
}
