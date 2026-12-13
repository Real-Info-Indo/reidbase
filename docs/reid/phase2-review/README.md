# Phase 2 review: live prompts against v4.0

12 December 2026. Branch `reid-ai-v4-phase1`. Nothing here is live: no edge function imports the new assembler yet.

## What to read

For each case there are three files:

- `<mode>.<tier>.live.txt`: the prompt the live function sends today (RAG path).
- `<mode>.<tier>.v4.txt`: the new assembled prompt.
- `<mode>.<tier>.diff`: a raw diff. Most of it shows as changed because v4.0 rewrites the text, so this summary is the better guide.

RAG content, personalisation and memory are shown as placeholders. They are runtime data and stay as they are.

Regenerate with `node scripts/reid/compare-prompts.ts`.

## Headline numbers

| Mode | Tier | Live words | v4 words | "Freemium" live / v4 | Dash artefacts live / v4 | Contact details live / v4 |
|---|---|---|---|---|---|---|
| Data Analyst | Member (free) | 10,040 | 5,287 | 14 / 1 | 67 / 0 | 4 / 0 |
| Data Analyst | REID Base Member | 9,772 | 5,290 | 11 / 1 | 67 / 0 | 4 / 0 |
| Data Analyst | Enterprise | 9,727 | 5,290 | 11 / 1 | 67 / 0 | 4 / 0 |
| Sales Assistant | Enterprise | 7,841 | 4,333 | 4 / 1 | 59 / 0 | 4 / 0 |
| Marketing Assistant | Enterprise | 7,206 | 4,389 | 4 / 1 | 54 / 0 | 2 / 0 |
| Portfolio Analyst | Enterprise | 7,346 | 4,491 | 4 / 1 | 58 / 0 | 2 / 0 |

The one "Freemium" left in v4 is the rule that bans the word. Dash artefacts are em dashes and the " , " left where em dashes were stripped.

## How the new prompt is built

The order is: master (manual 4.10), anchor figures, the user's plan, mode (manual 5.x), self-review (4.11), component rules, entry prompts (Data Analyst only), then few-shot (empty for now).

- Manual text is copied word for word by `scripts/reid/extract-prompts.mjs`. A test fails if the files drift from the manual.
- **Two additions not in the brief's order.** Anchor figures come from `config/anchors.json`, because the master refers to "the anchor figures supplied with this prompt". A one-line "The user is on [plan]" comes from `config/tiers.json`.
- **Component rules: interim version.** The prompt uses the brief's chart rule in today's ```` ```chart ```` format, because the front end cannot render `reid-visual` blocks until Phase 4. The full component rules are written and tested but switched off.
- **Entry prompt order.** The manual's placeholders put the entry prompt blocks before the component rules; the brief puts them after. I followed the brief. Neither order changes any rule.

## Changes from the manual (your decisions)

All recorded in `prompts/DEVIATIONS.json`, each tied to the manual text it changes. The build stops if that text moves.

| ID | Where | Change | Decided |
|---|---|---|---|
| DEV-1 | Data Analyst | Occupancy is a simple average of monthly rows; ADR stays weighted by count (manual says weight both; change log E7) | 11 December |
| DEV-2 | Sales Assistant | Open to REID Base Team and REID Base Enterprise (manual says Enterprise only; change log B7) | 11 December |
| DEV-3 (R1) | Master, IDENTITY | A pasted listing is benchmarked against REID data at the user's plan depth, with the financial disclaimer. Not refused | 12 December |
| DEV-4 (R3) | Master | Today's PDF and download rule, word for word: summarise, then point to the download button | 12 December |
| DEV-5 (R2) | Master | Manual 3.4 known data gaps, word for word (8 rows; the "RAG document graphics" row is left out as a document note) | 12 December |
| DEV-6 (R4) | Master, RESPONSE QUALITY | Mixed sales and rental answers lead with transactions, pricing and supply; rental questions lead with rental | 12 December |
| DEV-7 (R5) | Data Analyst | Out-of-scope work (content, owned property review, deal positioning) is not done here: the data that bears on it, then the right mode and plan | 12 December |

R6 (Sales discovery step) and R7 (follow-up progression table) are dropped, as agreed: v4.0 covers both.

## What v4.0 changes in behaviour (intended)

- **Tier naming.** Member (free), REID Base Member, REID Base Team, REID Base Enterprise. "Freemium" is gone, including from the tier header the code adds today.
- **Yields for every tier.** Free users get a yield estimate on regional inputs. Today the prompt says "Do not model a specific property" for free and Member.
- **Disclaimer.** "REID provides market intelligence, not financial advice." on estimates, benchmarks and buy, sell, hold, pricing or timing answers. No live prompt has this today.
- **Charts.** Shown automatically when the data qualifies, instead of only on request.
- **Contact details.** No email, WhatsApp or link in any reply; the UI button handles contact.
- **Entry buttons.** "Off-Plan Market" is replaced by "Emerging Markets", using the manual's four trigger strings.
- **Time windows.** "Latest" means the trailing 12 months to the most recent full month, and the window is held across turns.
- **Formatting.** The live code asks for markdown headings and bullet points in every reply. v4.0 asks for prose, with headings only in long replies. The headings rule is in `buildRagSystemPrompt`, so it is removed when the new prompt is wired in (Phase 3).

## Tests

- `src/test/reid-v4-assemble.test.ts` checks the order, your decisions and each of DEV-3 to DEV-7, in every mode.
- `src/test/prompts-ordering.test.ts` still checks the live files. Its 6 failures came from headings that changed from "—" to " , " when the em dashes were stripped. The heading match now accepts either separator. The ordering assertions themselves are unchanged.
- Full suite: 144 pass. Two failures in `AppraisalRequest.test.tsx` also fail on the clean branch and are unrelated.

Two things live in code rather than the prompt, and they stay:

- `buildFreeRagContent` strips location-level data from the RAG content before a free user's prompt is built.
- The fresh market context prefix.

## Still open (unchanged from Phase 0)

- Depth split between the paid tiers: `config/tiers.json` marks this `confirmed: false`.
- Disclaimer wording.
- Whether the Q3 2026 anchors are current: `config/anchors.json` is marked `confirmed: false`.
- Key Markets list: 10 locations marked unconfirmed in `config/locations.json`.
- Plan chip copy: `config/plans.json` is a draft, marked `confirmed: false`.
- Entry-prompt IDs.
- Minimum sample count.
