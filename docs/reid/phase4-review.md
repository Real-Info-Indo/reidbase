# Phase 4 review: rendering and components

12 December 2026. Branch `reid-ai-v4-phase1`, uncommitted. Nothing is live.

## What to look at

The gallery is at `/dev/components` on a local dev server (`npm run dev`). It only exists in development builds; production builds leave it out. Each fixture says what you should see. There is a phone-width toggle and a tier switch.

## What was built

| Brief step | Built |
|---|---|
| 1. Replies as markdown | Already the case. Replies without components render exactly as today (tested). |
| 2. Block renderer | `reid-visual` blocks are checked with the same code the server uses (C1 and C3 to C8, plus the two-component limit), so the browser and the checks can't disagree. Invalid blocks are dropped and the prose stays. An unfinished block shows a placeholder while the reply streams. |
| 3. Priority 1 components | Metric strip, location card, range band, method note (collapsed), follow-up chips, plan chip. |
| 4. Gallery | Eighteen fixture replies, including two sets of broken blocks and one over the limits. |

Design choices that follow the brief:

- **Layout.** Two columns at most. Change shows as an arrow in one colour, never green or red. Zero reads "flat".
- **Source line.** Every component shows its source line, plus a "Small sample" marker when the server flags a thin sample.
- **Location card.** Shows the name and region from `config/locations.json`. It also shows the Emerging Market label (5 locations). The Key Market label is hidden for the 10 Key Markets until their classification is confirmed (change log E6), because a wrong label is the worst kind of error.
- **Plan chip.** Wording comes from `config/plans.json` and names the user's next plan: Member (free) to REID Base Member, Member to Team, Team to Enterprise. Never shown on Enterprise. The button opens the pricing page the app already uses.
- **Copy, share and PDF.** These carry the prose only, not the component data.

## Wiring

- **v2 function.** The app calls `reid-chat-v2` only when `VITE_REID_CHAT_V2` is `"true"`. It is off by default, and nothing changes until you switch it on at release.
- **With v2 on, the app also:**
  - handles the `replace` event when a reply is regenerated after a tier leak;
  - shows "Sales Assistant is not on your current plan. It is available on REID Base Team." instead of "session expired" when a mode isn't on the plan;
  - treats a server "interrupted" notice like a dropped connection.
- **Contact button.** "Contact the REID data team" already exists under replies that mention the data team, and opens the WhatsApp popup. v2 prompts keep that phrase, so the button keeps working.
- **Config for the browser.** The browser loads only `ui-config.generated.ts`: locations, plans and limits. It never loads the prompts.

## Priority 2 components (13 December 2026)

You approved the gallery and asked for priority 2. All 13 components are now built, and `reid-chat-v2` uses the full component rules: the model writes `reid-visual` components instead of today's chart blocks. The live functions are unchanged.

| Component | What it shows |
|---|---|
| Comparison table (K2) | Units in the headers. Cells from your inputs or derived figures are marked, with a key underneath. "n/a" for missing values. Scrolls sideways on a phone rather than squashing. |
| Trend line (K5) | Title says what the data shows. Occupancy axis 0 to 100%, ADR axis from $0. Two axes only for ADR with occupancy. An incomplete latest period is dashed, with a note. |
| Bar comparison (K6) | Horizontal bars from zero, so place names fit on a phone. Values at the bar ends, and a dashed Bali-wide reference line. |
| Composition donut (K7) | Five or fewer slices, shares listed beside it, base count underneath. |
| Yield calculator (K8) | Uses the REID method from manual 4.9, with operating costs at 50% unless stated. The user can change price, ADR, occupancy and costs, and the yields update. On a leasehold it notes how many years the price takes to recover against the years left on the lease. |
| Stat card (K10) | One large figure, change by arrow, source line. |
| Property record card (K12) | Never more than five records. Bedrooms, size, tenure and lease years on one line. |

To make the model's output match the renderer exactly, I made two supporting changes:

- **Prompt.** `prompts/shared/component-rules.md` now names the exact fields for each component (for example `records[micro_location, bedrooms, build_size_sqm, tenure, lease_years, price]`). It previously described them loosely. The rules themselves haven't changed.
- **Checks.**
  - C1 now checks the full shape of each component: row lengths, units, tenure values, and occupancy between 0 and 100.
  - D2 now checks only comparison-table cells marked as REID data. Cells marked as your inputs or derived are left out.

## Tests

- 25 renderer tests: formatting, parsing, all 13 components, the limits, both sets of failure fixtures and legacy replies. The yield calculator test checks the arithmetic and that changing an input recalculates.
- Full suite: 227 pass. The 2 failures are the `AppraisalRequest` tests that also fail on the clean branch.
- Type check of the changed files: clean.

## Open items carried forward

- **Plan chip copy.** Still a draft (`plans.json` confirmed false).
- **Key Market labels.** Hidden until confirmed.
- **Location card regions.** Region comes from manual 3.6. Please check one or two in the gallery (Pererenan shows "Mengwi").
