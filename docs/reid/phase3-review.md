# Phase 3 review: server-side checks and the check log

12 December 2026. Branch `reid-ai-v4-phase1`, uncommitted.

Nothing here is live:

- The four `chat-*` functions are unchanged.
- The new function, `reid-chat-v2`, is not called by the app.
- The log table is not created.

## Your decisions, as built

| Decision | How it is built |
|---|---|
| Sentence-buffered streaming | Prose goes to the browser one sentence at a time, after the tier check (D1) and the mechanical fixes. Charts and components are held until their block closes, then checked whole. Other code blocks pass through untouched. |
| One new function | `supabase/functions/reid-chat-v2/` serves all four modes. It keeps each mode's live routing: the classifier, SQL, the fallback on a failed query, live stats, listing links, attachments and memory. It uses the v4.0 prompts. |
| Paid-tier depth logged only | Member (free) neighbourhood figures are enforced. Depth beyond REID Base Member or Team is logged as `fail` but not blocked. Flip `paidDepthEnforced` in `config/checks.json` once the split is confirmed. |
| Log table applied by you | The migration is in `supabase/migrations-pending/`, outside the folder Supabase or Lovable would run. Until it exists, results go to the function log and replies are unaffected. |

## What happens to a reply

1. **Access.**
   - Mode access is checked against `config/tiers.json` before any work. A mode not on the user's plan returns 403 with the plan that unlocks it.
   - Anonymous callers are Member (free) and can use Data Analyst only.
   - Team gets Sales Assistant, with database queries.
2. **Data.**
   - Member (free) gets the market text without neighbourhood sections, as today.
   - Paid tiers get a database query when the classifier asks for one, as today.
3. **Prompt.** The approved v4.0 prompt, then personalisation and memory, then the market text. On the SQL path the model gets the query rows instead of the market text, as the live explain step does.
4. **While streaming.**
   - **Each sentence:** D1, then L1, L2, L5 and L7 fixes.
   - **Each closed block:** C1 and C3 to C8, then D1, D2, D8, D6 and D4, then the C2 limit.
   - **Leaks:** if a sentence leaks gated data, nothing more is sent. The reply is regenerated once with the finding stated, checked again with any remaining leaking sentences removed, and sent as a `replace` event.
5. **At the end.** The detection-only checks run (A1, A2, L3, L4, L6, L8, L9, D3, D5, D7). One log row is written per live check.

## The checks

| Check | Action | Notes |
|---|---|---|
| L1 em dashes | Fix | A spaced dash becomes ", " and a range becomes "to". This replaces the " , " artefact the old mechanical swap left. |
| L2 emojis | Fix | |
| L5 links, emails, phones | Fix | The whole sentence is removed, so no "contact us at ." fragment is left. A bare domain such as Booking.com is logged, not removed. |
| L7 British spelling | Fix | The manual 2.7 list. "license" changes only as a noun. |
| L3, L4, L6, L8, L9, A1, A2 | Log | As in the Phase 1 baseline. L9 is logged high. |
| C1 schema | Drop block | Covers both `reid-visual` and today's chart blocks. A location card must name a neighbourhood in manual 3.6. A plan chip is never shown on Enterprise. |
| C2 limits | Drop extras | Two components and one chart. Follow-up chips don't count. One plan chip. |
| C3 geography and window | Drop block | `reid-visual` data components only. Today's chart format has no such fields. |
| C4 chart trigger | Drop block | Line: 4 or more periods. Bar: 3 to 10 items. Donut: 5 or fewer categories, summing to 100. Two axes only for ADR with occupancy. |
| C5 change unit | Drop block | Points for rate metrics, percent for dollar and count metrics, "flat" for zero. |
| C6 card and chip fields | Ignore extra fields | |
| C7 chips | Trim | 3 or fewer; labels of 2 to 5 words. |
| C8 estimates | Drop block | Yield, payback and scenarios only in a range band, calculator or method note. |
| D1 tier leak | Regenerate once, then strip; components dropped | Member (free): a neighbourhood name and a figure in one sentence. If the sentence also names the region or Bali-wide, it is logged as ambiguous, not regenerated. |
| D2 component values | Drop block, logged high | Each value must appear in the query rows, anchors, market text or the user's message, within rounding. |
| D3 prose numbers | Log | Heuristic. Same sources as D2; small numbers are ignored. |
| D4 property records | Truncate to 5 | |
| D5 window | Log | Flags when "12 months to [month]" changes from earlier in the conversation and the reply doesn't say the data updated. |
| D6 sample size | Drop under 10; low-confidence marker from 10 to 29 | These are the brief's proposed numbers, still unconfirmed. Applies only when the query rows carry a count column. |
| D7 prose repeats component | Log | |
| D8 regional proxy | Drop block | The user asked about a neighbourhood, and the component shows other data without naming the region or Bali-wide. |

There are tests for every check with passing and failing samples, and for the stream checker. One test confirms the output is identical whatever the chunk size. Results: 201 pass. Two `AppraisalRequest` tests fail, and they fail on the clean branch too.

## Check log design (for your review)

Table `public.reid_response_checks` has one row per live check per reply: 27 rows per reply.

| Column | Holds |
|---|---|
| `reply_id` | Also sent to the browser in the first stream event, so a reply on screen can be matched to its rows |
| `conversation_id` | The app's conversation id |
| `function_version` | `reid-chat-v2` |
| `prompt_version` | A hash of every prompt and config file, so a result traces to the exact prompts used |
| `mode`, `tier`, `data_path` | `data_path` is `rag`, `sql` or `sql_failed` |
| `check_id`, `outcome`, `severity` | Outcome: `pass`, `fail`, `fixed`, `dropped`, `trimmed`, `marked`, `regenerated` or `not_applicable`. Severity is high for D1, D2 and L9 |
| `block_type`, `findings` | Findings are up to 10 excerpts of 300 characters each, from the AI's reply only |

- **No user identifiers.** The user's message is not stored.
- **Access.** Row-level security is on, with no policies: only the edge function's service role can write or read.
- **Monitoring view.** `reid_response_checks_daily` gives pass, fail and corrected counts per day, check, mode, tier and prompt version.

Questions for you:

1. Is 27 rows per reply acceptable? The alternative is one row per reply with a JSON column, which is smaller but harder to chart.
2. Should rows be deleted after a period, for example 180 days?

## Carried forward from the live explain prompt

The live SQL explain step has rules that manual v4.0 doesn't have. I kept them in `prompts/shared/data-path-sql.md`, used only on the SQL path, with dashes replaced:

- the data source rule;
- sample-size wording;
- percentile ranges.

Its markdown-headings and chart-on-request rules are left out, because v4.0 replaces them. The failed-query instruction is kept word for word. Please confirm you are happy to keep these.

## Known limits

- **Not run under Deno.** Deno isn't installed here. The function type-checks with TypeScript, and the check code is tested in Node, but the first real run will be a preview deploy in Phase 5.
- **Front end not done.** The `replace` and `meta` events, the low-confidence marker and the 403 plan message need the Phase 4 front end. v2 is only reachable once that flag exists.
- **Regeneration delay.** When a free-tier leak triggers a regeneration, the user waits for a full non-streamed reply.
- **Heuristic D checks.** D1 depth, D3 and D5 read free text and will have false positives. They are logged for review, not blocked.
- **C3 and `source`.** The component rules don't yet ask the model for a `source` field on every component. That is aligned in Phase 4 with the renderer, for your sign-off.
- **Duplicate file.** `src/test/text-checks.test 2.ts` is still there, an identical copy of `text-checks.test.ts`.
