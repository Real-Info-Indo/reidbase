# Claude Code Brief: Ingest REID AI Manual v4.1 into reidbase

**For:** Claude Code, working in the `reidbase` repo with Tom
**Date:** 11 December 2026
**Read this file first, then the three source documents, before touching any code.**

## 1. What you are doing and why

REID Base AI is a Bali property market intelligence chat product. Its behaviour is defined in two documents that currently live outside the code. Your job is to bring them into the repo as the single source of truth, so that prompts, tier rules, response checks and tests all come from the same files and cannot drift apart.

Tom is the founder and the only developer. He approves every change that affects live users.

## 2. Source documents

Place these in the repo under `docs/reid/` (Tom will supply them):

| File | What it is | Authority |
| --- | --- | --- |
| `manual-v4.1.md` | REID AI Operating Manual v4.1: voice, data rules, tiers, modes, prompts, question bank, QA tests | Wins on all content, data, voice, tier and advice rules |
| `manual-change-log.md` | Every change from v3.9, plus items still to confirm | Tells you what is new and what is unresolved |
| `response-makeup-brief.md` | How a reply is assembled: anatomy, response shapes, 16 components, chart rule, presentation standards, 44 rule checks, safe release path | Wins on reply structure and components only |

Precedence: manual over brief. Where the brief's Section 9 lists manual edits as "needed", most are now done in v4.0 and v4.1; the change log is the current status.

## 3. Ground rules

- **Ask, don't guess.** Anything marked "to confirm", "[verify]" or listed in Section 8 below is unresolved. Do not invent an answer. Ask Tom, or build it as configurable and leave it marked.
- **Stop at every gate.** Each phase in Section 5 ends with a gate. Summarise what you found or built in plain language and wait for Tom's go-ahead.
- **No live changes without approval.** Never push to `main`, deploy an edge function, change a feature flag or publish without Tom's explicit approval in the session.
- **Never weaken a check to pass it.** Do not edit a rule, check, test, expected result or baseline to turn a failure into a pass. If a check looks wrong, say so and let Tom decide.
- **Read-only first.** Phase 0 changes nothing.
- **User-facing text:** British English, no em dashes, no emojis, no links, email addresses or phone numbers in anything the AI says.
- **Lovable coexistence.** The repo two-way syncs with Lovable on `main`. Keep changes to Lovable-generated UI minimal and say which files you touched. Put a header comment on files that are now managed in code: "Managed in code. Do not edit through Lovable."
- **Release** using the `release-response-update` skill once Phase 5 is reached.

## 4. Target structure

Adapt names to the repo's conventions and to what the edge function runtime (Deno) can load easily. JSON or TypeScript modules are preferred over YAML for anything the edge function reads at runtime.

```text
docs/reid/                      source documents (read-only reference)
prompts/
  master.md                     manual 4.10
  modes/data-analyst.md         manual 5.1 (incl. yield estimator and entry prompt blocks)
  modes/sales-assistant.md      manual 5.2
  modes/marketing-assistant.md  manual 5.3
  modes/portfolio-analyst.md    manual 5.4
  shared/self-review.md         manual 4.11
  shared/component-rules.md     brief Sections 2 to 6, written as model instructions
  few-shot/<mode>.md            empty until Tom approves examples
config/
  tiers.json                    entitlements per tier (manual 4.5)
  locations.json                neighbourhood -> region -> classification (manual 3.6)
  plans.json                    plan chip names, copy and actions (brief K13)
  anchors.json                  anchor figures with a window field (manual 4.10, 10)
rules/
  response-rules.json           the 44 checks (brief Section 7): id, description, source rule, layer, action
checks/                         live check implementations, one module per check group (A, C, D, L)
evals/
  questions.json                manual Section 7 bank plus 8.4 tier and mode tests, with expected behaviour per tier
  grader.md                     instructions for the graded (G) checks
  baselines/                    saved eval runs
releases/                       release notes written by the release skill
```

## 4a. Already found in the repo (11 December 2026, read-only look)

Confirm these in Phase 0 rather than rediscovering them:

- **Prompts live in code, per mode.** The app calls one edge function per mode (`chat-data-analyst`, `chat-sales-assistant`, `chat-marketing-assistant`, `chat-portfolio-analyst`; see `src/pages/NewAnalysis.tsx`). There is also an older combined `chat` function with its own copies of the mode prompts; check whether anything still calls it.
- **Master rules are `_shared/global-rules.ts`** and are appended after the mode prompt in every mode function, so the master rules are always present. v4.0 puts master first; the order is a choice to make in Phase 2, not a defect.
- **Tiers in code** (`_shared/entitlements.ts`): `free` = Member (free), `reid_base` = REID Base Member, `reid_base_pro` = REID Base Team (legacy "Pro" alias), `enterprise` = REID Base Enterprise. The source of truth is the `user_entitlements` table. Keep these IDs; map display names in config.
- **The code is ahead of the v3.9 manual on data.** `_shared/rag-content.ts` holds Q3 2026 figures (12 months to September 2026): $151 ADR, 52.4% occupancy, $300k median leasehold, 9.6% gross and 4.8% net yield. The 2025 figures ($178, 53%, $280k, 12.3%, 6.1%) in the manual are older. Anchors go in `config/anchors.json` from the code, not from the manual.
- **Occupancy weighting conflict.** The RAG says occupancy is a simple average of monthly rows and must not be weighted by listing count; manual 5.1 says weight by COUNT. Do not build check D2 or any chart on occupancy until Tom decides (change log E7). Resolved 11 December 2026: simple average.
- **Location-level rental data is already allowed** for paid tiers in the live Data Analyst prompt ("Standard tier rules apply"). The v3.9 "not yet available" line is not live.
- **Still live and changed by v4.0:** the lower-tier yield rule "Do not model a specific property" (now: all tiers can estimate), the "Freemium" naming rules, and "see our pricing plans" wording.
- **Punctuation artefacts.** Some prompts show " , " where em dashes were replaced mechanically (for example "conversationally , explain"). Clean these when moving prompts to files.
- **Model:** `google/gemini-3-flash-preview`, called through a gateway from the chat functions.
- **`.env` is tracked** but holds only the publishable Supabase URL, project ID and anon key, which are public by design. Never add secret keys to it.
- **Existing tests:** `src/test/prompts-ordering.test.ts` reads the mode function source. Keep it passing or update it with Tom's approval when prompts move to files.

## 5. Phases

### Phase 0: Audit (read-only)

Find and report:

1. How prompts reach the model today: where the text lives, whether the master prompt is always loaded before the mode prompt, and how mode is selected. **This matters:** v4.0 mode prompts no longer repeat the master rules (change log C1). If the master is not always loaded, flag it before anything else.
2. Whether the live prompt text contains any of these v3.9 problems: "Location-level rental data is not yet available", "Never use the word \"Member\"", "Pro" as a tier name, URLs or contact details, em dashes in scripts, "North Canggu", "Begin each response by reflecting or paraphrasing". Tom has said location-level rental data should not be blocked for paid tiers; confirm whether the live prompt is blocking it.
3. Where the user's tier comes from (database table, auth claim) and how the edge function reads it.
4. The model and provider in use, and how the chat function calls it.
5. What the SQL or retrieval path returns, and whether structured rows could be passed to the front end alongside the reply (brief open question Q2).
6. The exact text of the four landing page entry buttons, compared with manual Section 6 (change log B14).
7. How the chat reply is rendered in the front end (plain text, markdown, library).
8. How edge functions are deployed when code changes arrive from GitHub (automatic or via Lovable).

**Gate:** report findings to Tom. Change nothing.

### Phase 1: Baseline

1. Build the eval harness: run every question in `evals/questions.json` through the current live prompts, at each tier the question targets, using the production model.
2. Implement the deterministic checks that apply to today's replies (L1 to L9, A1, A2) and the graded checks (G1 to G10, using a second model call with `evals/grader.md`).
3. Save the run as the first baseline, with pass rates per check and every hard fail (D1, D2, G3, G7, L9) listed with the reply text.

**Gate:** Tom reviews the baseline. This is the measure the new version must beat.

### Phase 2: Single source of truth

1. Create the prompt files from manual v4.1, verbatim. Assemble the final prompt in code in this order: master, mode, self-review, component rules, entry prompt blocks (Data Analyst only), few-shot.
2. Create the config files. `tiers.json` must make the Base Member, Base Team and Base Enterprise depth configurable because the split is still to confirm (Section 8).
3. Create `rules/response-rules.json` from brief Section 7.
4. Show Tom a diff between the live prompt text and the new assembled prompt for each mode.

**Gate:** Tom approves the new prompts before they are used anywhere.

### Phase 3: Server-side enforcement and live checks

1. Enforce tier gating in the chat edge function before the reply reaches the browser (check D1). The browser check is display only.
2. Implement the remaining live checks (C1 to C8, D1 to D8). Mechanical fixes only where the brief allows (L1, L2, L5, L7, C2, C7, D4); everything else logs or blocks.
3. Log every check result and every dropped component to a table (reply id, check id, result, tier, mode).
4. Unit tests for every check, each with passing and failing sample replies.

**Gate:** tests pass; Tom reviews the check log design.

### Phase 4: Rendering and components

1. Render replies as markdown.
2. Add the `reid-visual` block renderer with schema validation per component (brief Section 4). Show a placeholder while a block is still streaming; drop invalid blocks and keep the prose.
3. Build priority 1 components first: metric strip (K1), location card (K3), range band (K4), method note (K9), follow-up chips (K11), plan chip (K13). Location card and plan chip values come from `config/`, never from the model.
4. Build a dev-only component gallery page with fixture replies, including failure cases.

**Gate:** Tom approves the gallery at phone width.

### Phase 5: Evaluate and release

1. Run the eval on the new prompts and checks, compare with the Phase 1 baseline.
2. If there are no hard fails and no pass-rate drops, release with the `release-response-update` skill: new edge function version behind a flag, preview test per tier, publish, switch, monitor.

## 6. Data rules you must not get wrong

- **Tiers (manual 4.5):** Member is free and regional only, for sales and rental. REID Base Member and above get location-level data. Location-level rental data is live and gated exactly like sales.
- **Windows (manual 4.7):** "latest" or no period means the trailing 12 months to the most recent full month; a named period means those dates. Every component carries its window.
- **Weighting:** ADR is weighted by listing count. Occupancy is a simple average of monthly rows, never weighted by count (Tom, 11 December 2026).
- **Units:** percentage points for occupancy, yield and shares; percent for ADR, prices, revenue and counts; "flat" for zero.
- **No financial disclaimer:** removed from every reply on 15 December 2026. Only the regulatory note remains, for ownership, zoning, licensing, compliance and development questions (manual 4.2). A reply that adds "not financial advice" fails G3.
- **Classification:** region and market labels come only from `config/locations.json` (manual 3.6). A wrong region is the highest-trust failure REID has.

## 6a. Response style (manual v4.1, brief Section 2)

Adopted 16 December 2026. These shape Phases 2 to 4:

- **Informed view.** Prompts give a clear, evidence-based view (where a figure sits, what drives it) and never buy, sell, hold or offer instructions. Mild judgements about the market or a property's position ("compelling", "defensive", "stretched") are allowed when the evidence is shown (Tom, 17 December 2026). Graded checks G3 and G11.
- **Visuals by default.** Any reply with REID figures includes at least one table, chart or metric strip (check C9).
- **Ranges and percentiles.** The query layer should return P25, median, P75 and counts alongside averages where samples allow, so components can show the spread (check D11). Values come from query rows, never the model.
- **Projections: phase 2, do not build yet.** Tom has asked to finish the response architecture first. When it starts: Level 1 only, low, base and high scenarios computed in code at query time from REID's monthly history (from 2022) for that metric and geography (check D10); first confirm metric definitions are consistent across the history. Until then, forward-looking questions get history, trend and a statement that REID does not project yet.
- **Work trace and source cards.** The edge function writes the trace from its own step log (check D9) and fills source cards from query metadata (dataset, window, filters, record count). Never expose SQL, table or column names (manual 4.3).
- **Fair value ranges.** Computed in code from comparable sales rows (at least 5; criteria in manual 4.2), P25 to P75 price per sqm applied to build size, never by the model (check D12). Comparable criteria as manual 4.2 (confirmed by Tom, 17 December 2026): same neighbourhood or flagged region, property type, bedrooms and tenure; leasehold terms within 5 years of the subject; sold in the last 24 months.
- **Work trace format.** Follow the fixed step vocabulary in brief Section 4 (Work trace guide).
- **Conversational length and speed.** About one phone screen by default (check G12); keep the quick-question path fast.

## 7. Samples are not ground truth

The sample replies in manual Sections 5 and 6 carry v3.9 figures, some marked [verify] (change log D1 to D8). Do not use them as few-shot examples or as expected values in tests until Tom has confirmed them. Tests should check behaviour (structure, tier handling, units, disclaimer, no fabrication), not specific market figures, unless the figure comes from the data the test itself queries.

## 8. Open items to raise with Tom

| Item | Where it bites |
| --- | --- |
| Depth split between REID Base Member, Base Team and Base Enterprise | `tiers.json`, D1, plan chip trigger, tests T2 and T4 |
| Window behind the anchor figures | `anchors.json`, sample replies |
| Whether structured query rows can reach the front end | D2, D3 |
| Minimum sample count for rendering a component (proposed: none below 10 records, low-confidence marker from 10 to 29) | D6 |
| Entry button strings in Lovable versus manual Section 6, or switch to entry-prompt IDs | Entry prompt blocks |
| Key Markets list (classifications marked *) | `locations.json`, location card |
| Projections (phase 2): metric definitions consistent across monthly history from 2022 | D10, K16 |
| Confirm the Q3 2026 anchor set in the code is current | `anchors.json` |

Decided since this list was written (do not re-ask): occupancy weighting and Sales Assistant tier (11 December 2026), financial disclaimer removed (15 December), mild judgements allowed and fair value comparable criteria as manual 4.2 (17 December). Details in the change log, sections E, F and G.
