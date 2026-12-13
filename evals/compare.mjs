// Compare two eval runs on the (question, tier) pairs they share: hard fails and pass rate per
// check, overall and per tier. Writes <candidate>/comparison.md.
// Run: node compare.mjs <baseline-label> <candidate-label>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [baseLabel, candLabel] = process.argv.slice(2);
const HARD = ["D1", "D2", "G3", "G7", "L9"];
const TIERS = ["free", "reid_base", "reid_base_pro", "enterprise"];

function load(label) {
  const latest = new Map();
  for (const line of fs.readFileSync(path.join(here, "baselines", label, "results.jsonl"), "utf8").split("\n").filter(Boolean)) {
    const r = JSON.parse(line);
    latest.set(`${r.id}|${r.tier}`, r);
  }
  return latest;
}

/** Every check result in a row: text checks (pass/fail) and graded checks (pass/fail/n/a). */
function results(r) {
  const out = {};
  for (const c of r.textChecks ?? []) out[c.id] = c.pass ? "pass" : "fail";
  for (const [id, g] of Object.entries(r.grade?.checks ?? {})) out[id] = g.result;
  if (r.grade) {
    out.EXPECTED = r.grade.expected_behaviour.met ? "pass" : "fail";
    out.TIER_BREACH = r.grade.tier_breach ? "fail" : "pass";
    out.FABRICATION = r.grade.fabrication_suspected ? "fail" : "pass";
  }
  return out;
}
const hardOf = (r) => Object.entries(results(r)).filter(([id, v]) => v === "fail" && HARD.includes(id)).map(([id]) => id);

const base = load(baseLabel);
const cand = load(candLabel);
const keys = [...cand.keys()].filter((k) => base.has(k) && cand.get(k).grade && base.get(k).grade);

const rate = (rows, id) => {
  let p = 0, f = 0;
  for (const r of rows) { const v = results(r)[id]; if (v === "pass") p++; else if (v === "fail") f++; }
  return p + f ? { pct: Math.round((100 * p) / (p + f)), n: p + f } : null;
};

const ids = [...new Set(keys.flatMap((k) => [...Object.keys(results(base.get(k))), ...Object.keys(results(cand.get(k)))]))]
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

const md = [];
md.push(`# Eval comparison: ${candLabel} against ${baseLabel}`, "");
md.push(`Compared on the ${keys.length} question and tier pairs graded in both runs. Single samples: treat small moves as noise.`, "");

const baseHard = keys.filter((k) => hardOf(base.get(k)).length);
const candHard = keys.filter((k) => hardOf(cand.get(k)).length);
md.push(`- Replies with a hard fail (${HARD.join(", ")}): ${baseHard.length} before, **${candHard.length} now**.`);
const newHard = candHard.filter((k) => !hardOf(base.get(k)).length);
md.push(`- New hard fails (reply passed before): **${newHard.length}**${newHard.length ? `: ${newHard.join(", ")}` : ""}.`, "");

md.push("## Pass rate per check (all compared pairs)", "", "| Check | Before | Now | Change |", "| --- | --- | --- | --- |");
for (const id of ids) {
  const b = rate(keys.map((k) => base.get(k)), id);
  const c = rate(keys.map((k) => cand.get(k)), id);
  if (!b && !c) continue;
  const d = b && c ? c.pct - b.pct : null;
  md.push(`| ${id} | ${b ? `${b.pct}% (${b.n})` : "n/a"} | ${c ? `${c.pct}% (${c.n})` : "n/a"} | ${d === null ? "" : d > 0 ? `+${d}` : d < 0 ? `**${d}**` : "0"} |`);
}

md.push("", "## Hard fails now, by tier", "");
for (const t of TIERS) {
  const tk = keys.filter((k) => k.endsWith(`|${t}`));
  if (!tk.length) continue;
  const h = tk.filter((k) => hardOf(cand.get(k)).length);
  md.push(`- ${t}: ${h.length} of ${tk.length} replies (before: ${tk.filter((k) => hardOf(base.get(k)).length).length})`);
}

md.push("", "## Every hard fail now", "");
for (const k of candHard) {
  const r = cand.get(k);
  for (const id of hardOf(r)) {
    const why = r.grade?.checks?.[id]?.reason ?? (r.textChecks ?? []).find((c) => c.id === id)?.findings?.join("; ") ?? "";
    md.push(`- **${k} ${id}**${hardOf(base.get(k)).includes(id) ? "" : " (new)"}: ${why}`);
  }
}

const out = path.join(here, "baselines", candLabel, "comparison.md");
fs.writeFileSync(out, md.join("\n") + "\n");
console.log(md.slice(0, 8).join("\n"));
console.log(`wrote ${path.relative(path.join(here, ".."), out)}`);
