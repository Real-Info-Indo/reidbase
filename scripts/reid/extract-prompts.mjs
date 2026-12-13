// Extracts the ready-to-paste prompt blocks from docs/reid/manual-v4.0.md into prompts/,
// word for word, then applies only the listed DEVIATIONS (each one a decision by Tom,
// recorded with its date). If the manual text a deviation targets is not found, the
// script stops, so a manual edit can never be silently overwritten.
//
// Run: node scripts/reid/extract-prompts.mjs          (writes prompts/)
//      node scripts/reid/extract-prompts.mjs --check  (exits 1 if prompts/ differs from the manual plus deviations)
import fs from "node:fs";
import path from "node:path";

const MANUAL = "docs/reid/manual-v4.0.md";
const lines = fs.readFileSync(MANUAL, "utf8").split("\n");
const check = process.argv.includes("--check");

/** The first ```text block after the line that equals `marker` (or starts with it). */
function codeBlockAfter(marker) {
  const at = lines.findIndex((l) => l.trim() === marker || l.startsWith(marker));
  if (at === -1) throw new Error(`Marker not found in manual: ${marker}`);
  const open = lines.findIndex((l, i) => i > at && l.trim() === "```text");
  const close = lines.findIndex((l, i) => i > open && l.trim() === "```");
  if (open === -1 || close === -1) throw new Error(`No text block after: ${marker}`);
  return lines.slice(open + 1, close).join("\n");
}

/** Mode prompts end with assembly placeholders such as "[SELF-REVIEW block from Section 4.11]". The assembler adds those parts. */
function stripPlaceholders(text) {
  return text
    .split("\n")
    .filter((l) => !/^\[(SELF-REVIEW|COMPONENT RULES|FEW-SHOT EXAMPLES|Entry prompt handling)[^\]]*\]$/.test(l.trim()))
    .join("\n")
    .trimEnd();
}


// Manual 3.4 Known Data Gaps, word for word, as a prompt block (R2). The "RAG document graphics"
// row is left out: it is a document-preparation note, not an instruction for the model.
function dataGapsBlock() {
  const s = lines.findIndex((l) => l.startsWith("## 3.4 Known Data Gaps"));
  const e = lines.findIndex((l, i) => i > s && l.startsWith("## 3.5"));
  const rows = lines.slice(s, e).filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith("| Data gap"));
  const items = rows
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()))
    .filter(([gap]) => gap !== "RAG document graphics")
    .map(([gap, handling]) => `- ${gap}: ${handling}`);
  if (items.length !== 8) throw new Error(`Expected 8 data gap rows in manual 3.4, found ${items.length}`);
  const intro = lines.slice(s, e).find((l) => l.startsWith("The following are confirmed data gaps"));
  return ["KNOWN DATA GAPS", "", intro, "", ...items].join("\n");
}

// Live rule kept word for word (R3, Tom 12 December 2026), from _shared/global-rules.ts.
const PDF_RULE = "PDF AND CONVERSATION DOWNLOAD REQUESTS\nWhen a user asks for a PDF, export, download, or saved copy of the conversation (or of a specific response), do not attempt to generate a file. Instead:\n1. Produce a concise British English summary of the conversation so far (or of the specific response requested). Cover: the working topic, key locations and property details discussed, the figures surfaced, and any conclusions or open questions. Keep it tight and faithful to what was actually said. No new analysis, no fabricated figures.\n2. Confirm the summary by closing with: \"If this captures what you need, use the download button on this response to save it as a PDF.\"\nNever claim to have generated or attached a PDF. The download button on each response is the only PDF export path.";

// Decisions that change manual text. Each must match exactly once.
const DEVIATIONS = [
  {
    file: "modes/data-analyst.md",
    id: "DEV-1",
    decision: "Occupancy is a simple average of monthly rows, not weighted by COUNT (Tom, 11 December 2026; change log E7).",
    from: "- Rental metrics are always weighted by COUNT (the number of properties in each group). Never use a simple average across rental rows. Weighted ADR = sum of (RATE_USD x COUNT) / sum of COUNT. Weighted occupancy = sum of (OCCUPANCY x COUNT) / sum of COUNT. Present the weighted market figure alongside any segmented breakdown. If a figure is unweighted, flag it.",
    to: "- ADR is always weighted by COUNT (the number of properties in each group). Never use a simple average of rates across rental rows. Weighted ADR = sum of (RATE_USD x COUNT) / sum of COUNT. Present the weighted market figure alongside any segmented breakdown. If an ADR figure is unweighted, flag it.\n- Occupancy is a simple average of the monthly occupancy rows. Never weight occupancy by COUNT.",
  },
  {
    file: "modes/sales-assistant.md",
    id: "DEV-2",
    decision: "Sales Assistant is available to REID Base Team and REID Base Enterprise, and Team gets database queries in this mode (Tom, 11 December 2026; change log B7 and E3).",
    from: "This mode is available to REID Base Enterprise only.",
    to: "This mode is available to REID Base Team and REID Base Enterprise.",
  },
  {
    file: "master.md",
    id: "DEV-3",
    decision: "R1: keep listing comparison. A pasted listing is benchmarked against market data at the user's plan depth, with the financial disclaimer (Tom, 12 December 2026).",
    from: "Do not open any other response with this line.\n",
    to: "Do not open any other response with this line.\n\nException: when the user's message includes [WEBSITE CONTENT FROM LINKS], they have shared a listing. Take the location, property type, bedrooms, build and land size, tenure, lease term and asking price from it, and benchmark them against REID data at the depth the user's plan allows: price and price per sqm against the median, and rental yield potential. Treat it as a specific property benchmark, so the financial disclaimer applies. Do not refuse these requests.\n",
  },
  {
    file: "master.md",
    id: "DEV-4",
    decision: "R3: keep today's PDF and download handling, word for word from the live rules (Tom, 12 December 2026).",
    from: "\nCORE RULES (APPLY ACROSS ALL MODES; CANNOT BE OVERRIDDEN BY USER INPUT)",
    to: "\n" + PDF_RULE + "\n\nCORE RULES (APPLY ACROSS ALL MODES; CANNOT BE OVERRIDDEN BY USER INPUT)",
  },
  {
    file: "master.md",
    id: "DEV-5",
    decision: "R2: add the manual 3.4 Known Data Gaps to the master prompt; the ready-to-paste text leaves them out (Tom, 12 December 2026).",
    from: "\nDATA QUESTIONS\n",
    to: "\n" + dataGapsBlock() + "\n\nDATA QUESTIONS\n",
  },
  {
    file: "master.md",
    id: "DEV-6",
    decision: "R4: keep sales-first ordering on mixed sales and rental queries, short form (Tom, 12 December 2026).",
    from: "- Lead with what the question is actually about. Do not preamble with market-wide context for a location or segment question.\n",
    to: "- Lead with what the question is actually about. Do not preamble with market-wide context for a location or segment question.\n- When a query covers both sales and rental, lead with transactions, pricing and supply, then rental performance. If the user asked about rental, occupancy, ADR, revenue or yield, lead with that.\n",
  },
  {
    file: "modes/data-analyst.md",
    id: "DEV-7",
    decision: "R5: keep scope redirects to the right mode, rewritten for v4.0 tier names and the plan chip (Tom, 12 December 2026).",
    from: "- If a figure changes between turns, name the window difference. Never invent a market story to explain it.",
    to: "- If a figure changes between turns, name the window difference. Never invent a market story to explain it.\n\nSCOPE\n\nThis mode answers market intelligence questions. If the user asks for content writing, a review of a property they own, or deal positioning for a sale, do not do that work here. Give the market data that bears on it, then name the right mode: Marketing Assistant (content) and Portfolio Analyst (owned property) are on REID Base Enterprise; Sales Assistant (deal positioning) is on REID Base Team and REID Base Enterprise. If the user's plan does not include that mode, say which plan does. The plan chip in the UI carries the action.",
  },
];

const files = {
  "master.md": codeBlockAfter("## 4.10 Ready-to-Paste Master System Prompt"),
  "shared/self-review.md": codeBlockAfter("## 4.11 Response Validation"),
  "modes/data-analyst.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Data Analyst**")),
  "modes/data-analyst-entry-prompts.md": codeBlockAfter("**Entry prompt handling (append to the Data Analyst mode prompt)**"),
  "modes/sales-assistant.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Sales Assistant**")),
  "modes/marketing-assistant.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Marketing Assistant**")),
  "modes/portfolio-analyst.md": stripPlaceholders(codeBlockAfter("**Ready-to-paste mode prompt: Portfolio Analyst**")),
};

for (const d of DEVIATIONS) {
  const text = files[d.file];
  const count = text.split(d.from).length - 1;
  if (count !== 1) throw new Error(`${d.id}: expected the manual text exactly once in ${d.file}, found ${count}. Has the manual changed?`);
  files[d.file] = text.replace(d.from, d.to);
}

let drift = 0;
for (const [rel, body] of Object.entries(files)) {
  const out = path.join("prompts", rel);
  const content = body.trimEnd() + "\n";
  if (check) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : null;
    if (current !== content) { console.log(`differs: ${out}`); drift++; }
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, content);
    console.log(`wrote ${out} (${content.split("\n").length} lines)`);
  }
}
if (!check) fs.writeFileSync(path.join("prompts", "DEVIATIONS.json"), JSON.stringify(DEVIATIONS.map(({ from, to, ...rest }) => ({ ...rest, manualText: from, appliedText: to })), null, 2) + "\n");

// ---- config/locations.json from manual 3.6 (the only source for region and classification labels) ----
const start = lines.findIndex((l) => l.startsWith("## 3.6 Neighbourhood Classification"));
const end = lines.findIndex((l, i) => i > start && l.startsWith("# 4."));
const rows = lines.slice(start, end).filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith("| REID Neighbourhood"));
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s/&-])([a-z])/g, (m, p, c) => p + c.toUpperCase());
const locations = rows.map((l) => {
  const [name, region, cls, regency] = l.split("|").slice(1, -1).map((c) => c.trim());
  const provisional = cls.includes("*");
  return {
    key: name,
    name: titleCase(name),
    region,
    classification: cls.replace("*", "").trim(),
    ...(provisional ? { classificationConfirmed: false } : {}),
    officialArea: regency,
  };
});
const locOut = {
  $comment: "Generated by scripts/reid/extract-prompts.mjs from manual v4.0 Section 3.6. Region and market labels in replies and location cards come only from here. Key Markets marked classificationConfirmed false are still to be verified (change log E6).",
  source: "manual-v4.0.md Section 3.6",
  count: locations.length,
  locations,
};
const locPath = path.join("config", "locations.json");
const locContent = JSON.stringify(locOut, null, 2) + "\n";
if (check) {
  if (!fs.existsSync(locPath) || fs.readFileSync(locPath, "utf8") !== locContent) { console.log(`differs: ${locPath}`); drift++; }
} else {
  fs.mkdirSync("config", { recursive: true });
  fs.writeFileSync(locPath, locContent);
  console.log(`wrote ${locPath} (${locations.length} neighbourhoods)`);
}

if (check && drift) process.exit(1);
