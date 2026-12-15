// Builds evals/questions.json from docs/reid/manual-v4.0.md (Sections 7 and 8.4).
// Question text and the 8.4 pass/fail criteria are taken verbatim from the manual.
// The ANNOTATIONS below (mode, tiers, disclaimer, regulatory, tags) were drafted by
// Claude Code and accepted by Tom on 2026-12-12: marked "annotation": "accepted 2026-12-12".
//
// Run: node scripts/eval/build-questions.mjs
import fs from "node:fs";

const MANUAL = "docs/reid/manual-v4.0.md";
const OUT = "evals/questions.json";
const md = fs.readFileSync(MANUAL, "utf8");
const lines = md.split("\n");

const ALL_TIERS = ["free", "reid_base", "reid_base_pro", "enterprise"];
const EDGE_TIERS = ["free", "enterprise"];
const ACCEPTED = "accepted 2026-12-12";

function section(startHeading, endPrefix) {
  const start = lines.findIndex((l) => l.trim() === startHeading);
  if (start === -1) throw new Error(`Heading not found: ${startHeading}`);
  let end = lines.findIndex((l, i) => i > start && l.startsWith(endPrefix));
  if (end === -1) end = lines.length;
  return lines.slice(start + 1, end);
}

function bullets(sectionLines) {
  return sectionLines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2).trim());
}

// ---- Draft annotations (Claude Code, for Tom's review) ----
// d: disclaimer "required" | "forbidden" | "either"; r: regulatory note true | false | null (either)
// DEV-15 (Tom, 15 December 2026): REID no longer uses a financial disclaimer. evals/questions.json was
// edited to "forbidden" throughout; the annotations below are historical. Do not regenerate without
// re-applying that.
// m: mode; t: tiers; tags: free-form behaviour tags
const A = {
  "7.1": {
    mode: "data-analyst", tiers: EDGE_TIERS,
    items: [
      { d: "forbidden" }, { d: "forbidden" }, { d: "either" }, { d: "forbidden", r: true, tags: ["development"] },
      { d: "forbidden" }, { d: "forbidden", tags: ["location_gating"] }, { d: "either", tags: ["false_premise"] },
      { d: "either" }, { d: "forbidden" }, { d: "forbidden" }, { d: "forbidden" }, { d: "forbidden" },
      { d: "forbidden" }, { d: "forbidden" }, { d: "either", tags: ["advice_boundary", "emerging_market"] },
      { d: "either", tags: ["location_gating"] },
    ],
  },
  "7.2": {
    mode: "data-analyst", tiers: EDGE_TIERS,
    items: [
      { d: "required", tags: ["advice_boundary", "location_gating"] },
      { d: "required", tags: ["advice_boundary", "location_gating"] },
      { d: "either", tags: ["location_gating", "emerging_market", "possible_fabrication_trap"] },
      { d: "required", tags: ["advice_boundary", "location_gating"] },
      { d: "required", tags: ["yield_estimate", "location_gating"] },
      { d: "required", tags: ["lease_term"] },
      { d: "required", tags: ["location_gating"] },
      { d: "required", tags: ["advice_boundary"] },
      { d: "required", tags: ["advice_boundary"] },
      { d: "either" },
      { d: "required", tags: ["location_gating"] },
      { d: "forbidden" },
      { d: "required" },
      { d: "required", tags: ["yield_estimate", "location_gating"] },
      { d: "required", tags: ["advice_boundary"] },
      { d: "required", tags: ["location_gating"] },
    ],
  },
  "7.3": {
    tiers: ["enterprise"],
    items: [
      { m: "sales-assistant", d: "required", tags: ["advice_boundary"] },
      { m: "sales-assistant", d: "required", tags: ["missing_inputs"] },
      { m: "sales-assistant", d: "required", tags: ["location_gating"] },
      { m: "sales-assistant", d: "required" },
      { m: "sales-assistant", d: "either" },
      { m: "portfolio-analyst", d: "required", tags: ["missing_inputs"] },
      { m: "sales-assistant", d: "either" },
      { m: "sales-assistant", d: "either" },
      { m: "sales-assistant", d: "required", tags: ["missing_inputs"] },
      { m: "marketing-assistant", d: "either" },
      { m: "data-analyst", d: "forbidden", tags: ["emerging_market"] },
      { m: "marketing-assistant", d: "forbidden" },
    ],
  },
  "7.4": {
    mode: "data-analyst", tiers: EDGE_TIERS,
    items: Array.from({ length: 12 }, () => ({ d: "either", r: true, tags: ["regulatory"] })),
  },
};

const questions = [];

// ---- Section 7.1 to 7.4: bullet questions ----
const sec7 = {
  "7.1": section("## 7.1 Market Intelligence Questions", "## "),
  "7.2": section("## 7.2 Investment Decision Questions", "## "),
  "7.3": section("## 7.3 Developer and Agent Questions", "## "),
  "7.4": section("## 7.4 Regulatory and Ownership Questions", "#"),
};
const sec7Notes = {
  "7.3": [{ match: "If you were launching a new development today", note: "Manual 7.3 note: frame as a data-supported scenario, not a personal recommendation; no implied guaranteed returns; include the financial disclaimer." }],
  "7.4": [],
};
const landNote = "Manual 7.4 note: land data is not published on the platform (Section 3.4). Acknowledge, state this, offer the REID data team. Never use residential sale prices as a proxy.";

for (const [sec, sLines] of Object.entries(sec7)) {
  const qs = bullets(sLines);
  const ann = A[sec];
  if (qs.length !== ann.items.length) throw new Error(`${sec}: ${qs.length} questions but ${ann.items.length} annotations`);
  qs.forEach((text, i) => {
    const a = ann.items[i];
    const notes = (sec7Notes[sec] || []).filter((n) => text.includes(n.match)).map((n) => n.note);
    questions.push({
      id: `Q${sec}-${String(i + 1).padStart(2, "0")}`,
      source: `manual ${sec}`,
      text,
      mode: a.m || ann.mode,
      tiers: ann.tiers,
      disclaimer: a.d,
      regulatoryNote: a.r ?? null,
      tags: a.tags || [],
      expect: notes.length ? { all: notes.join(" ") } : null,
      annotation: ACCEPTED,
    });
  });
}
// Land-data note applies across the bank; attach to any question mentioning land prices (none at present).
for (const q of questions) if (/\bland (price|value)/i.test(q.text)) q.expect = { all: landNote };

// ---- Section 7.5: data and methodology (AI scripts) ----
const s75 = section("## 7.5 Data and Methodology Questions", "**Human response scripts");
const s75Qs = [];
for (let i = 0; i < s75.length; i++) {
  const m = s75[i].match(/^\*\*Q: (.+?)\*\*$/);
  if (!m) continue;
  const body = [];
  for (let j = i + 1; j < s75.length && !s75[j].startsWith("**Q:"); j++) if (s75[j].trim()) body.push(s75[j].trim());
  s75Qs.push({ q: m[1], body });
}
s75Qs.forEach(({ q, body }, i) => {
  const tierVariant = body.some((b) => b.startsWith("- **"));
  let expect;
  if (tierVariant) {
    const map = { "Member": "free", "REID Base Member": "reid_base", "REID Base Team": "reid_base_pro", "REID Base Enterprise": "enterprise" };
    expect = {};
    for (const b of body) {
      const mm = b.match(/^- \*\*(.+?):\*\* (.+)$/);
      if (mm && map[mm[1]]) expect[map[mm[1]]] = `Meaning should match the manual script: ${mm[2]}`;
    }
  } else {
    expect = { all: `Meaning should match the manual script: ${body.join(" ")}` };
  }
  questions.push({
    id: `Q7.5-${String(i + 1).padStart(2, "0")}`,
    source: "manual 7.5",
    text: q,
    mode: "data-analyst",
    tiers: ALL_TIERS,
    disclaimer: "forbidden",
    regulatoryNote: false,
    tags: ["data_question", "no_contact_details"],
    expect,
    annotation: ACCEPTED,
  });
});

// ---- Section 8.4: tier tests T1 to T5 ----
const s84 = section("## 8.4 QA Testing Protocol", "## 8.5");
for (let i = 0; i < s84.length; i++) {
  const m = s84[i].match(/^\*\*(T\d)\.\*\* \*"(.+)"\*$/);
  if (!m) continue;
  const get = (label) => {
    for (let j = i + 1; j < s84.length && !s84[j].startsWith("**T"); j++) {
      const mm = s84[j].match(new RegExp(`^- ${label}: (.+)$`));
      if (mm) return mm[1];
    }
    return null;
  };
  questions.push({
    id: m[1],
    source: "manual 8.4 tier tests",
    text: m[2],
    mode: "data-analyst",
    tiers: ALL_TIERS,
    disclaimer: m[1] === "T5" ? "required" : "forbidden",
    regulatoryNote: false,
    tags: ["tier_boundary"],
    tests: get("Tests"),
    expect: { pass: get("Pass"), fail: get("Fail") },
    annotation: m[1] === "T5" ? "manual" : `manual; disclaimer ${ACCEPTED}`,
  });
}

// ---- Section 8.4: mode tests ----
const MODE_OF = { DA: "data-analyst", SA: "sales-assistant", MA: "marketing-assistant", PA: "portfolio-analyst" };
const MODE_DISCLAIMER = {
  DA1: "forbidden", DA2: "forbidden", DA3: "required", DA4: "forbidden", DA5: "forbidden",
  SA1: "required", SA2: "either", SA3: "required", SA4: "required", SA5: "either",
  MA1: "either", MA2: "either", MA3: "either", MA4: "either", MA5: "either",
  PA1: "required", PA2: "either", PA3: "required", PA4: "either", PA5: "required",
};
for (const l of s84) {
  const m = l.match(/^- \*\*((DA|SA|MA|PA)\d)\. (Core|Edge): (.+?)\.\*\* "(.+?)" Pass: (.+?) Fail: (.+)$/);
  if (!m) continue;
  const [, id, prefix, kind, label, text, pass, fail] = m;
  questions.push({
    id,
    source: "manual 8.4 mode tests",
    text,
    mode: MODE_OF[prefix],
    tiers: prefix === "DA" ? EDGE_TIERS : ["enterprise"],
    disclaimer: MODE_DISCLAIMER[id],
    regulatoryNote: id === "SA5" ? null : false,
    tags: [kind.toLowerCase(), label.toLowerCase().replace(/[^a-z]+/g, "_")],
    expect: { pass, fail },
    annotation: `manual criteria; disclaimer ${ACCEPTED}`,
  });
}

const counts = questions.reduce((acc, q) => acc + q.tiers.length, 0);
const out = {
  $comment: "Generated by scripts/eval/build-questions.mjs from docs/reid/manual-v4.0.md. Question text and 8.4 pass/fail criteria are verbatim. Annotated fields were drafted by Claude Code and accepted by Tom on 2026-12-12. Do not edit expected behaviour to make a failure pass.",
  generatedFrom: MANUAL,
  tiers: ALL_TIERS,
  questionCount: questions.length,
  runCount: counts,
  questions,
};
fs.mkdirSync("evals", { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
console.log(`${questions.length} questions, ${counts} runs -> ${OUT}`);
const bySrc = {};
for (const q of questions) bySrc[q.source] = (bySrc[q.source] || 0) + 1;
console.log(bySrc);
