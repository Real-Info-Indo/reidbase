// Managed in code. Do not edit through Lovable.
//
// REID AI v4.0 prompt assembler (brief Phase 2). Pure function, no I/O, runs in Deno and Node.
// Approved by Tom at the Phase 2 gate (12 December 2026). Used only by reid-chat-v2, which the app
// does not call until the front-end flag exists; the live chat-* functions are untouched.
//
// Order (brief Phase 2, step 1):
//   master (+ anchor figures, + current user's plan), mode, self-review, component rules,
//   entry prompt blocks (Data Analyst only), data-path rules (SQL replies only), few-shot.
// The anchor block and the plan line are not in the brief's list: the master prompt refers to
// "the anchor figures supplied with this prompt", and the model must know the user's plan.

import { PROMPT_DATA } from "./prompts.generated.ts";

export type Mode = "data-analyst" | "sales-assistant" | "marketing-assistant" | "portfolio-analyst";
export type TierId = "free" | "reid_base" | "reid_base_pro" | "enterprise";

export interface AssembleOptions {
  mode: Mode;
  tier: TierId;
  /**
   * "interim" (default): chart rules only, in the ```chart format the current front end renders.
   * "full": the reid-visual component rules. Only once the Phase 4 renderer is live.
   */
  components?: "interim" | "full";
  /**
   * Which data the reply is built on. "sql": live database rows follow in the user message.
   * "sql_failed": the query failed or returned nothing. "rag" (default): market intelligence text only.
   * The sql blocks are kept from the live explain prompt (prompts/shared/data-path-*.md).
   */
  dataPath?: "rag" | "sql" | "sql_failed";
}

export interface AssembledPrompt {
  text: string;
  /** Section names in order, for tests and the check log. */
  sections: string[];
}

const SEP = "\n\n";

function formatValue(f: { value: number; unit: string }): string {
  if (f.unit === "USD") return f.value >= 1000 ? `$${Math.round(f.value / 1000)}k` : `$${f.value}`;
  if (f.unit === "pct") return `${f.value}%`;
  return `${f.value} ${f.unit}`;
}

function formatChange(f: { change?: number; changeUnit?: string }): string {
  if (f.change === undefined) return "";
  if (f.change === 0) return ", flat year-on-year";
  const dir = f.change > 0 ? "up" : "down";
  const size = Math.abs(f.change);
  return f.changeUnit === "pp"
    ? `, ${dir} ${size} percentage points year-on-year`
    : `, ${dir} ${size}% year-on-year`;
}

export function anchorBlock(): string {
  const a = PROMPT_DATA.anchors;
  const lines = a.figures.map((f) => `- ${f.label}: ${formatValue(f)}${formatChange(f as { change?: number; changeUnit?: string })}`);
  return [
    "ANCHOR FIGURES",
    "",
    `Bali-wide reference figures for the ${a.window.label}. Use them as benchmarks and to correct inflated premises. Always state this window with them.`,
    ...lines,
  ].join("\n");
}

export function userPlanBlock(tier: TierId): string {
  const t = PROMPT_DATA.tiers.tiers[tier];
  const name = "displayNameLong" in t ? t.displayNameLong : t.displayName;
  // "Member" (free) and "REID Base Member" (paid) are easily confused: say plainly which rules apply (v2.4 eval, T4 and T5).
  const rules = t.paid
    ? `This is a paid plan with full data access: give location, bedroom, tenure and segment figures as the data allows. The Member (free) rules do not apply to this user: no plan notice, no regional-only limit, and no upgrade or plan prompts.`
    : `Apply the Member (free) rules in TIER ACCESS: island-wide and regional figures only, with the plan notice for neighbourhood detail.`;
  return [
    "CURRENT USER",
    "",
    `The user is on ${name}. ${rules} Refer to the plan only by this name.`,
  ].join("\n");
}

export function assemblePrompt(opts: AssembleOptions): AssembledPrompt {
  const { mode, tier, components = "interim", dataPath = "rag" } = opts;
  if (!(mode in PROMPT_DATA.modes)) throw new Error(`Unknown mode: ${mode}`);
  if (!(tier in PROMPT_DATA.tiers.tiers)) throw new Error(`Unknown tier: ${tier}`);

  const parts: Array<[string, string]> = [
    ["master", PROMPT_DATA.master],
    ["anchors", anchorBlock()],
    ["user-plan", userPlanBlock(tier)],
    ["mode", PROMPT_DATA.modes[mode]],
    ["self-review", PROMPT_DATA.selfReview],
    ["components", components === "full" ? PROMPT_DATA.componentRules : PROMPT_DATA.chartRulesInterim],
  ];
  if (mode === "data-analyst") parts.push(["entry-prompts", PROMPT_DATA.entryPrompts]);
  if (dataPath === "sql") parts.push(["data-path", PROMPT_DATA.dataPathSql]);
  if (dataPath === "sql_failed") parts.push(["data-path", PROMPT_DATA.dataPathSqlFailed]);
  const fewShot = PROMPT_DATA.fewShot[mode];
  if (fewShot.trim()) parts.push(["few-shot", `FEW-SHOT EXAMPLES\n\n${fewShot}`]);

  return { text: parts.map(([, t]) => t.trim()).join(SEP), sections: parts.map(([n]) => n) };
}
