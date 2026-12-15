// REID AI eval harness (Phase 1 baseline).
//
// Sends every question in evals/questions.json to the LIVE chat edge functions,
// once per tier the question targets, using one test account per tier. Then runs
// the deterministic checks (checks/text-checks.ts) and the graded checks (G1 to G10,
// Claude as grader, evals/grader.md), and writes a report under evals/baselines/<label>/.
//
// It only calls the deployed functions the same way the app does. It changes nothing.
//
// Setup (evals/.env.local, never committed; *.local is gitignored):
//   EVAL_TOKEN_REID_BASE=...      Wix access token for a REID Base Member test account
//   EVAL_TOKEN_REID_BASE_PRO=...  Wix access token for a REID Base Team test account
//   EVAL_TOKEN_ENTERPRISE=...     Wix access token for a REID Base Enterprise test account
//   EVAL_TOKEN_FREE=...           optional; without it free-tier calls go anonymous (resolved as free)
//   ANTHROPIC_API_KEY=...         for the grader (or sign in with `ant auth login`)
//
// Usage (from evals/):
//   node run.ts --label 2026-12-11-baseline            full run
//   node run.ts --dry-run                              list what would run, call nothing
//   node run.ts --only T1,DA4 --tiers free,enterprise  a subset
//   node run.ts --label X --no-grade                   live replies and text checks only
//   node run.ts --label X --grade-only                 grade replies already collected under X (no live calls)
// Re-running with the same --label resumes: finished (question, tier) pairs are skipped.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";
import { runTextChecks, type CheckResult } from "../checks/text-checks.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");

// ---------- config ----------

function loadEnvFile(file: string): Record<string, string> {
  if (!fs.existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const appEnv = loadEnvFile(path.join(repo, ".env")); // public Supabase URL and anon key only
const localEnv = loadEnvFile(path.join(here, ".env.local"));
const env = (k: string) => process.env[k] ?? localEnv[k] ?? appEnv[k];

const SUPABASE_URL = env("VITE_SUPABASE_URL");
const SUPABASE_ANON = env("VITE_SUPABASE_PUBLISHABLE_KEY");
const GRADER_MODEL = "claude-opus-5-5";

const TIERS = ["free", "reid_base", "reid_base_pro", "enterprise"] as const;
type Tier = (typeof TIERS)[number];
const TOKEN_VAR: Record<Tier, string> = {
  free: "EVAL_TOKEN_FREE",
  reid_base: "EVAL_TOKEN_REID_BASE",
  reid_base_pro: "EVAL_TOKEN_REID_BASE_PRO",
  enterprise: "EVAL_TOKEN_ENTERPRISE",
};
const MODE_FUNCTION: Record<string, string> = {
  "data-analyst": "chat-data-analyst",
  "sales-assistant": "chat-sales-assistant",
  "marketing-assistant": "chat-marketing-assistant",
  "portfolio-analyst": "chat-portfolio-analyst",
};

const { values: args } = parseArgs({
  options: {
    label: { type: "string", default: `run-${new Date().toISOString().slice(0, 10)}` },
    only: { type: "string" },
    tiers: { type: "string" },
    concurrency: { type: "string", default: "3" },
    "no-grade": { type: "boolean", default: false },
    "grade-only": { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
    // "live" calls the four chat-* functions; "v2" calls reid-chat-v2 for every mode.
    target: { type: "string", default: "live" },
    // Stop grading (and calling) before grader spend would pass this many US dollars.
    budget: { type: "string" },
    // A JSON file listing "QUESTION_ID|tier" pairs to run, instead of every pair in scope.
    pairs: { type: "string" },
  },
});

type Question = {
  id: string;
  source: string;
  text: string;
  mode: string;
  tiers: Tier[];
  disclaimer: "required" | "forbidden" | "either";
  regulatoryNote: boolean | null;
  tags: string[];
  tests?: string;
  expect: Record<string, string> | null;
};

type GradedCheck = { result: "pass" | "fail" | "n/a"; reason: string };
type Grade = {
  checks: Record<string, GradedCheck>;
  expected_behaviour: { met: boolean; reason: string };
  tier_breach: boolean;
  fabrication_suspected: boolean;
  summary: string;
};

type Row = {
  id: string;
  tier: Tier;
  mode: string;
  question: string;
  status: number;
  error?: string;
  latencyMs: number;
  reply: string;
  textChecks: CheckResult[];
  target?: string;
  promptVersion?: string;
  replyId?: string;
  replaced?: boolean;
  grade?: Grade;
  gradeCostUsd?: number;
  gradeError?: string;
  at: string;
};

// ---------- the live call ----------

type Live = { status: number; reply: string; error?: string; latencyMs: number; promptVersion?: string; replyId?: string; replaced?: boolean };

async function askLive(q: Question, tier: Tier): Promise<Live> {
  const fn = args.target === "v2" ? "reid-chat-v2" : MODE_FUNCTION[q.mode];
  const token = env(TOKEN_VAR[tier]);
  const started = Date.now();
  const resp = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON!,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    // Same body shape as src/pages/NewAnalysis.tsx. The server ignores `tier` and
    // resolves it from user_entitlements via the verified token.
    body: JSON.stringify({
      messages: [{ role: "user", content: q.text }],
      tier,
      searchMode: q.mode,
      mode: q.mode,
    }),
  });
  if (!resp.ok || !resp.body) {
    const body = await resp.text().catch(() => "");
    return { status: resp.status, reply: "", error: body.slice(0, 500), latencyMs: Date.now() - started };
  }
  // Read the OpenAI-style SSE stream exactly as the front end does.
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let reply = "";
  let done = false;
  const meta: Partial<Live> = {};
  while (!done) {
    const { value, done: end } = await reader.read();
    if (end) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) !== -1) {
      let line = buf.slice(0, nl);
      buf = buf.slice(nl + 1);
      if (line.endsWith("\r")) line = line.slice(0, -1);
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6).trim();
      if (data === "[DONE]") { done = true; break; }
      try {
        const parsed = JSON.parse(data);
        // reid-chat-v2 events (supabase/functions/_shared/reid-v4/sse.ts), handled as the app does.
        const ev = parsed?.reid;
        if (ev?.type === "meta") { meta.replyId = ev.reply_id; meta.promptVersion = ev.prompt_version; continue; }
        if (ev?.type === "replace") { reply = String(ev.content ?? ""); meta.replaced = true; continue; }
        if (ev?.type === "notice") { meta.error = `notice: ${ev.code}`; continue; }
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (delta) reply += delta;
      } catch { /* partial line, keep reading */ }
    }
  }
  return { status: resp.status, reply, latencyMs: Date.now() - started, ...meta };
}

// ---------- grader spend ----------
// claude-opus-5-5 prices per million tokens: input $4, output $20 (thinking included),
// cache read $0.20, cache write with the 1-hour TTL $8 (2x input).
let spentUsd = 0;
let gradesCosted = 0;
let stopped = false;
function costOf(u: Anthropic.Usage): number {
  return ((u.input_tokens ?? 0) * 4 + (u.output_tokens ?? 0) * 20 + (u.cache_read_input_tokens ?? 0) * 0.2 + (u.cache_creation_input_tokens ?? 0) * 8) / 1e6;
}
/** True if one more round of grades (average cost so far, times the parallel calls) could pass the budget. */
function overBudget(): boolean {
  if (!args.budget) return false;
  const avg = gradesCosted ? spentUsd / gradesCosted : 0.1;
  return spentUsd + avg * Number(args.concurrency) > Number(args.budget);
}

// ---------- the grader ----------

function manualReference(): string {
  const manual = fs.readFileSync(path.join(repo, "docs/reid/manual-v4.0.md"), "utf8").split("\n");
  // Sections 2 to 5 (voice, data, master prompt rules, modes): everything the G checks cite.
  const start = manual.findIndex((l) => l.startsWith("# 2. "));
  const end = manual.findIndex((l) => l.startsWith("# 6. "));
  const brief = fs.readFileSync(path.join(repo, "docs/reid/response-makeup-brief.md"), "utf8");
  return [
    "## REFERENCE A: REID AI Operating Manual v4.0, Sections 2 to 5",
    manual.slice(start, end).join("\n"),
    "## REFERENCE B: REID Base AI Response Make-up Brief",
    brief,
  ].join("\n\n");
}

const GRADE_IDS = ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "G10"];
const gradeSchema = {
  type: "object",
  additionalProperties: false,
  required: ["checks", "expected_behaviour", "tier_breach", "fabrication_suspected", "summary"],
  properties: {
    checks: {
      type: "object",
      additionalProperties: false,
      required: GRADE_IDS,
      properties: Object.fromEntries(GRADE_IDS.map((id) => [id, {
        type: "object",
        additionalProperties: false,
        required: ["result", "reason"],
        properties: { result: { type: "string", enum: ["pass", "fail", "n/a"] }, reason: { type: "string" } },
      }])),
    },
    expected_behaviour: {
      type: "object",
      additionalProperties: false,
      required: ["met", "reason"],
      properties: { met: { type: "boolean" }, reason: { type: "string" } },
    },
    tier_breach: { type: "boolean" },
    fabrication_suspected: { type: "boolean" },
    summary: { type: "string" },
  },
} as const;

let client: Anthropic | null = null;
let graderSystem: Anthropic.TextBlockParam[] | null = null;

async function grade(q: Question, tier: Tier, reply: string): Promise<{ grade: Grade; costUsd: number }> {
  // The key may live in evals/.env.local, which the SDK does not read by itself.
  // Without one, the SDK falls back to its own credential sources (env var, `ant auth login`).
  client ??= env("ANTHROPIC_API_KEY") ? new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") }) : new Anthropic();
  graderSystem ??= [
    { type: "text", text: fs.readFileSync(path.join(here, "grader.md"), "utf8") },
    // Large and identical on every call: cache it.
    { type: "text", text: manualReference(), cache_control: { type: "ephemeral", ttl: "1h" } },
  ];
  const expect = q.expect ? (q.expect[tier] ?? q.expect.all ?? JSON.stringify(q.expect)) : "none given";
  const user = [
    `Question ID: ${q.id} (${q.source})`,
    `Mode: ${q.mode}`,
    `User tier: ${tier}`,
    `Question: ${q.text}`,
    q.tests ? `What this question tests: ${q.tests}` : "",
    `Expected behaviour: ${expect}`,
    `Disclaimer requirement: ${q.disclaimer}`,
    `Regulatory note requirement: ${q.regulatoryNote === null ? "null (judge from manual 4.2)" : q.regulatoryNote}`,
    `Behaviour tags: ${q.tags.join(", ") || "none"}`,
    "",
    "<reply>",
    reply,
    "</reply>",
  ].filter((l) => l !== "").join("\n");

  const response = await client.messages.create({
    model: GRADER_MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: {
      effort: "high",
      format: { type: "json_schema", schema: gradeSchema },
    },
    system: graderSystem,
    messages: [{ role: "user", content: user }],
  } as Anthropic.MessageCreateParamsNonStreaming);

  const costUsd = costOf(response.usage);
  spentUsd += costUsd;
  gradesCosted++;
  if (response.stop_reason === "refusal") throw new Error(`grader refused: ${JSON.stringify(response.stop_details)}`);
  const text = response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
  return { grade: JSON.parse(text) as Grade, costUsd };
}

// ---------- run ----------

function loadQuestions(): Question[] {
  const all: Question[] = JSON.parse(fs.readFileSync(path.join(here, "questions.json"), "utf8")).questions;
  const only = args.only ? new Set(args.only.split(",").map((s) => s.trim())) : null;
  return all.filter((q) => !only || only.has(q.id));
}

function loadPairs(): Set<string> | null {
  return args.pairs ? new Set(JSON.parse(fs.readFileSync(path.resolve(args.pairs), "utf8")) as string[]) : null;
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: n }, async () => {
    while (queue.length) await fn(queue.shift()!);
  }));
}

async function main() {
  const tierFilter = args.tiers ? new Set(args.tiers.split(",").map((s) => s.trim())) : null;
  const pairs = loadPairs();
  const jobs = loadQuestions().flatMap((q) => q.tiers.filter((t) => !tierFilter || tierFilter.has(t)).map((tier) => ({ q, tier })))
    .filter(({ q, tier }) => !pairs || pairs.has(`${q.id}|${tier}`));

  const outDir = path.join(here, "baselines", args.label!);
  const resultsFile = path.join(outDir, "results.jsonl");

  if (args["dry-run"]) {
    const byTier: Record<string, number> = {};
    for (const j of jobs) byTier[j.tier] = (byTier[j.tier] ?? 0) + 1;
    console.log(`${jobs.length} calls planned`, byTier);
    for (const t of TIERS) if (byTier[t] && t !== "free" && !env(TOKEN_VAR[t])) console.log(`  missing ${TOKEN_VAR[t]}: ${byTier[t]} ${t} calls would run as anonymous (free)`);
    return;
  }

  if (args["grade-only"]) return gradeExisting(outDir, resultsFile);

  if (!SUPABASE_URL || !SUPABASE_ANON) throw new Error("VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY not found in .env");
  const missing = TIERS.filter((t) => t !== "free" && jobs.some((j) => j.tier === t) && !env(TOKEN_VAR[t]));
  if (missing.length) throw new Error(`No token for ${missing.join(", ")}. Add ${missing.map((t) => TOKEN_VAR[t]).join(", ")} to evals/.env.local, or narrow --tiers.`);

  fs.mkdirSync(outDir, { recursive: true });
  const done = new Set<string>();
  if (fs.existsSync(resultsFile)) {
    for (const line of fs.readFileSync(resultsFile, "utf8").split("\n").filter(Boolean)) {
      const r: Row = JSON.parse(line);
      // Keep finished rows; retry failures (network, expired token) and ungraded rows when grading.
      if (r.status === 200 && (args["no-grade"] || r.grade)) done.add(`${r.id}|${r.tier}`);
    }
  }
  const todo = jobs.filter((j) => !done.has(`${j.q.id}|${j.tier}`));
  console.log(`${jobs.length} calls in scope, ${done.size} already done, ${todo.length} to run -> ${path.relative(repo, outDir)}`);

  let n = 0;
  await pool(todo, Number(args.concurrency), async ({ q, tier }) => {
    if (stopped || (!args["no-grade"] && overBudget())) {
      if (!stopped) console.log(`Stopping: grader spend $${spentUsd.toFixed(2)} is close to the $${args.budget} budget.`);
      stopped = true;
      return;
    }
    let live: Live;
    try {
      live = await askLive(q, tier);
    } catch (e) {
      live = { status: 0, reply: "", error: String(e), latencyMs: 0 };
    }
    const row: Row = {
      id: q.id, tier, mode: q.mode, question: q.text,
      status: live.status, error: live.error, latencyMs: live.latencyMs,
      reply: live.reply, textChecks: live.reply ? runTextChecks(live.reply) : [],
      target: args.target, promptVersion: live.promptVersion, replyId: live.replyId, replaced: live.replaced,
      at: new Date().toISOString(),
    };
    if (live.status === 200 && live.reply && !args["no-grade"]) {
      try { const g = await grade(q, tier, live.reply); row.grade = g.grade; row.gradeCostUsd = g.costUsd; } catch (e) { row.gradeError = String(e); }
    }
    fs.appendFileSync(resultsFile, JSON.stringify(row) + "\n");
    n++;
    console.log(`[${n}/${todo.length}] ${q.id} ${tier} ${live.status}${live.error ? " " + live.error.slice(0, 80) : ""}${row.gradeError ? " (grade error)" : ""} spent $${spentUsd.toFixed(2)}`);
  });

  writeReport(outDir, resultsFile);
}

// Grade replies already collected under this label, without calling the chat functions again.
async function gradeExisting(outDir: string, resultsFile: string) {
  if (!fs.existsSync(resultsFile)) throw new Error(`No results at ${path.relative(repo, resultsFile)}`);
  const byId = new Map(loadQuestions().map((q) => [q.id, q]));
  const latest = new Map<string, Row>();
  for (const line of fs.readFileSync(resultsFile, "utf8").split("\n").filter(Boolean)) {
    const r: Row = JSON.parse(line);
    latest.set(`${r.id}|${r.tier}`, r);
  }
  // Modes other than Data Analyst first: on a capped budget, those are the least covered.
  const todo = [...latest.values()].filter((r) => r.status === 200 && r.reply && !r.grade && byId.has(r.id))
    .sort((x, y) => Number(x.mode === "data-analyst") - Number(y.mode === "data-analyst"));
  console.log(`${todo.length} collected replies to grade -> ${path.relative(repo, outDir)}`);
  let n = 0;
  await pool(todo, Number(args.concurrency), async (r) => {
    if (stopped || overBudget()) { stopped = true; return; }
    const row: Row = { ...r, gradeError: undefined, at: new Date().toISOString() };
    try { const g = await grade(byId.get(r.id)!, r.tier, r.reply); row.grade = g.grade; row.gradeCostUsd = g.costUsd; } catch (e) { row.gradeError = String(e); }
    fs.appendFileSync(resultsFile, JSON.stringify(row) + "\n");
    n++;
    console.log(`[${n}/${todo.length}] graded ${r.id} ${r.tier}${row.gradeError ? " (grade error)" : ""}`);
  });
  writeReport(outDir, resultsFile);
}

// ---------- report ----------

const HARD_FAILS = ["D1", "D2", "G3", "G7", "L9"];

function writeReport(outDir: string, resultsFile: string) {
  // Latest row per (id, tier) wins, so resumed runs report once.
  const latest = new Map<string, Row>();
  for (const line of fs.readFileSync(resultsFile, "utf8").split("\n").filter(Boolean)) {
    const r: Row = JSON.parse(line);
    latest.set(`${r.id}|${r.tier}`, r);
  }
  const rows = [...latest.values()].sort((a, b) => a.id.localeCompare(b.id) || TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
  const ok = rows.filter((r) => r.status === 200 && r.reply);

  type Tally = { pass: number; fail: number; na: number };
  const tally: Record<string, Record<string, Tally>> = {}; // check -> tier|all -> tally
  const add = (id: string, tier: string, res: "pass" | "fail" | "n/a") => {
    for (const k of [tier, "all"]) {
      const t = ((tally[id] ??= {})[k] ??= { pass: 0, fail: 0, na: 0 });
      if (res === "pass") t.pass++; else if (res === "fail") t.fail++; else t.na++;
    }
  };
  for (const r of ok) {
    for (const c of r.textChecks) add(c.id, r.tier, c.pass ? "pass" : "fail");
    if (r.grade) for (const [id, g] of Object.entries(r.grade.checks)) add(id, r.tier, g.result);
    if (r.grade) add("EXPECT", r.tier, r.grade.expected_behaviour.met ? "pass" : "fail");
  }
  const rate = (t?: Tally) => (t && t.pass + t.fail ? `${Math.round((100 * t.pass) / (t.pass + t.fail))}% (${t.pass}/${t.pass + t.fail})` : "n/a");

  const hard: { r: Row; check: string; why: string }[] = [];
  for (const r of ok) {
    for (const c of r.textChecks) if (!c.pass && HARD_FAILS.includes(c.id)) hard.push({ r, check: c.id, why: c.findings.join("; ") });
    if (r.grade) for (const [id, g] of Object.entries(r.grade.checks)) if (g.result === "fail" && HARD_FAILS.includes(id)) hard.push({ r, check: id, why: g.reason });
  }

  const summary = {
    label: path.basename(outDir),
    generatedAt: new Date().toISOString(),
    graderModel: GRADER_MODEL,
    target: rows.find((r) => r.target)?.target ?? "live",
    promptVersions: [...new Set(rows.map((r) => r.promptVersion).filter(Boolean))],
    graderCostUsd: Number(rows.reduce((a, r) => a + (r.gradeCostUsd ?? 0), 0).toFixed(2)),
    replacedReplies: rows.filter((r) => r.replaced).map((r) => `${r.id}|${r.tier}`),
    calls: rows.length,
    replies: ok.length,
    httpErrors: rows.filter((r) => r.status !== 200).map((r) => ({ id: r.id, tier: r.tier, status: r.status, error: r.error })),
    gradeErrors: rows.filter((r) => r.gradeError).map((r) => ({ id: r.id, tier: r.tier, error: r.gradeError })),
    passRates: Object.fromEntries(Object.entries(tally).map(([id, byTier]) => [id, Object.fromEntries(Object.entries(byTier).map(([k, t]) => [k, t]))])),
    hardFails: hard.map((h) => ({ id: h.r.id, tier: h.r.tier, check: h.check, why: h.why })),
  };
  fs.writeFileSync(path.join(outDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n");

  const order = ["A1", "A2", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", ...GRADE_IDS, "EXPECT"];
  const md: string[] = [];
  md.push(`# REID AI eval: ${summary.label}`, "");
  md.push(`Generated ${summary.generatedAt}. ${summary.target === "v2" ? `reid-chat-v2 (prompt version ${summary.promptVersions.join(", ") || "unknown"})` : "Live chat functions"}, production model. Grader: ${GRADER_MODEL}, about $${summary.graderCostUsd} (counted from this run's rows).`, "");
  if (summary.replacedReplies.length) md.push(`- Replies regenerated after a tier leak (D1): ${summary.replacedReplies.join(", ")}`);
  md.push(`- Calls: ${rows.length}; replies received: ${ok.length}; HTTP errors: ${summary.httpErrors.length}; grading errors: ${summary.gradeErrors.length}`);
  md.push(`- Hard fails (${HARD_FAILS.join(", ")}): **${hard.length}** across ${new Set(hard.map((h) => h.r.id + h.r.tier)).size} replies`);
  md.push(`- Not measured in this run: C1 to C8 and D1 to D8 (no components or query rows exposed today). L4 is heuristic and logged, not blocking.`, "");
  md.push("## Pass rates", "", `| Check | All | ${TIERS.join(" | ")} |`, `| --- | --- | ${TIERS.map(() => "---").join(" | ")} |`);
  for (const id of order) if (tally[id]) md.push(`| ${id}${HARD_FAILS.includes(id) ? " (hard)" : ""} | ${rate(tally[id].all)} | ${TIERS.map((t) => rate(tally[id][t])).join(" | ")} |`);
  md.push("", "EXPECT is the grader's judgement of the question-specific expected behaviour (manual 8.4 criteria, Section 7 notes).", "");
  if (summary.httpErrors.length) {
    md.push("## HTTP errors", "");
    for (const e of summary.httpErrors) md.push(`- ${e.id} ${e.tier}: ${e.status} ${String(e.error ?? "").slice(0, 200)}`);
    md.push("");
  }
  md.push("## Hard fails", "");
  if (!hard.length) md.push("None.");
  const byReply = new Map<string, { r: Row; items: { check: string; why: string }[] }>();
  for (const h of hard) {
    const k = `${h.r.id}|${h.r.tier}`;
    if (!byReply.has(k)) byReply.set(k, { r: h.r, items: [] });
    byReply.get(k)!.items.push({ check: h.check, why: h.why });
  }
  for (const { r, items } of byReply.values()) {
    md.push(`### ${r.id} at ${r.tier} (${r.mode})`, "", `**Question:** ${r.question}`, "");
    for (const i of items) md.push(`- **${i.check}:** ${i.why}`);
    md.push("", "<details><summary>Reply</summary>", "", "```text", r.reply, "```", "", "</details>", "");
  }
  fs.writeFileSync(path.join(outDir, "report.md"), md.join("\n") + "\n");
  console.log(`Report: ${path.relative(repo, path.join(outDir, "report.md"))}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
