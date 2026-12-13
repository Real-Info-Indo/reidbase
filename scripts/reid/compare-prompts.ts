// Writes the live system prompt and the new v4.0 assembled prompt side by side for review
// (brief Phase 2, step 5). Read-only on the live code. Run: node scripts/reid/compare-prompts.ts
// RAG content, personalisation and memory are left as placeholders: they are runtime data, not instructions.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { buildRagSystemPrompt } from "../../supabase/functions/_shared/utils.ts";
import { assemblePrompt, type Mode, type TierId } from "../../supabase/functions/_shared/reid-v4/assemble.ts";

const OUT = "docs/reid/phase2-review";
const CASES: Array<[Mode, TierId]> = [
  ["data-analyst", "free"], ["data-analyst", "reid_base"], ["data-analyst", "enterprise"],
  ["sales-assistant", "enterprise"], ["marketing-assistant", "enterprise"], ["portfolio-analyst", "enterprise"],
];

function liveModePrompt(mode: Mode): string {
  const src = fs.readFileSync(`supabase/functions/chat-${mode}/index.ts`, "utf8");
  const m = src.match(new RegExp(`"${mode}":\\s*\`([\\s\\S]*?)\`,?\\s*\\n};`));
  if (!m) throw new Error(`MODE_PROMPTS["${mode}"] not found`);
  return m[1].replace(/\\`/g, "`");
}

fs.mkdirSync(OUT, { recursive: true });
const rows: string[] = [];
for (const [mode, tier] of CASES) {
  const live = buildRagSystemPrompt(tier, "[RAG CONTENT: runtime data, not shown]", liveModePrompt(mode), undefined, "", undefined);
  const next = assemblePrompt({ mode, tier }).text + "\n\n[RAG CONTENT: runtime data, not shown]";
  const base = `${OUT}/${mode}.${tier}`;
  fs.writeFileSync(`${base}.live.txt`, live.trim() + "\n");
  fs.writeFileSync(`${base}.v4.txt`, next.trim() + "\n");
  let diff = "";
  try { execFileSync("diff", ["-u", `${base}.live.txt`, `${base}.v4.txt`]); } catch (e: any) { diff = e.stdout.toString(); }
  fs.writeFileSync(`${base}.diff`, diff);
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
  rows.push(`| ${mode} | ${tier} | ${words(live)} | ${words(next)} | ${count(live, /Freemium/g)} | ${count(next, /Freemium/g)} | ${count(live, /—| , /g)} | ${count(next, /—| , /g)} | ${count(live, /@realinfo|wa\.me|\+62/g)} | ${count(next, /@realinfo|wa\.me|\+62/g)} |`);
}
fs.writeFileSync(`${OUT}/stats.md`,
  "| Mode | Tier | Live words | v4 words | Live 'Freemium' | v4 'Freemium' | Live dash artefacts | v4 dash artefacts | Live contact details | v4 contact details |\n|---|---|---|---|---|---|---|---|---|---|\n" + rows.join("\n") + "\n");
console.log(fs.readFileSync(`${OUT}/stats.md`, "utf8"));
