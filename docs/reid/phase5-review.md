# Phase 5 review: eval and fixes

Managed in code. Do not edit through Lovable.

## Eval results

| Run | Replies graded | Replies with a hard fail (D1, D2, G3, G7, L9) |
| --- | --- | --- |
| `2026-12-baseline` (live chat functions) | 125 selected pairs | 89 |
| `2026-12-phase5-v2` (reid-chat-v2, prompt 99eeba215637) | 125 | 59 |
| `2026-12-phase5-v2-fixes` (prompt e71f939f82fe, DEV-8 to DEV-13) | the 59 failing pairs | 37 (no new fails) |

The comparisons are in `evals/baselines/<run>/comparison.md`. Grader spend: about $15.70 in total.

## Prompt fixes (approved by Tom, 13 December 2026)

DEV-8 to DEV-13 in `scripts/reid/extract-prompts.mjs`: advice and disclaimer rules, no neighbourhood names on regional figures, flagged proxies and Emerging Market confidence, data questions answered from manual 7.5, three more known gaps.

## Code-level fixes (approved by Tom, 13 December 2026)

What still failed after the prompt fixes, and the code change proposed for each:

| Still failing | Proposed change | Where |
| --- | --- | --- |
| Disclaimer missing where required, or present where it should not be (about 5 replies) | **A4.** A short classifier call, run alongside the rest of the preparation, decides per message whether the reply needs the disclaimer. The model is told the decision, its own disclaimer sentences are removed, and the disclaimer is placed once, before the closing question, only when required. A shared listing always counts as required (DEV-3). If the classifier fails, the model's own judgement stands. | `checks/advice.ts`, `checks/run.ts`, `reid-chat-v2/index.ts` |
| Legal and tax directions ("you must register", tax rates) and named verdicts ("the data points to North Badung", "the stronger play", "position the project at") (most of about 22 G3 fails) | **A3.** A sentence that gives one stops the stream, like a D1 tier leak. The reply is regenerated once with the finding stated; anything still present is removed. Kept narrow, so ordinary market sentences pass. | `checks/advice.ts`, `checks/run.ts` |
| Member replies labelling regional figures "North Badung (Canggu)" (3 replies) | A mechanical fix, logged under D1: in a Member sentence with a figure, "Region (Neighbourhood)" and "Neighbourhood (Region)" become the region name. Form only: the figure is already regional. | `checks/data.ts` (`fixRegionLabels`) |

Not covered by code: verdicts worded in other ways ("a better hedge", "the value lies in"), unflagged regional figures on paid plans, and bedroom shares given to REID Base Member. These need few-shot examples (manual 4.12) or a tighter paid-depth check once Tom confirms the paid split.

### Things to decide

1. A3 and A4 are new live checks. `rules/response-rules.json` is generated word for word from the Response Make-up Brief (37 checks), so it is unchanged; if approved, the brief gains A3 and A4.
2. The A4 classifier is one more model call per message through the Lovable gateway. It runs in parallel with the other preparation; on Member (free) replies, which have no database classifier, it may add up to about a second before the reply starts.
3. An A3 stop shows the user a reply that restarts, as a D1 stop already does.

### Checks run

- New tests: `src/test/reid-v4-advice-checks.test.ts` (A3, A4 including chunk-size independence, Member region labels).
- Full suite: 257 pass; the 2 AppraisalRequest failures were there before this work.
- `reid-chat-v2` type-checks clean.

## v2.4: yield disclaimer and paid plans (approved by Tom, 15 December 2026)

The v2.3 retest (2026-12-phase5-v2.3) took the 37 remaining hard-fail replies to 21, with no new hard fails. Two causes had a direct code fix:

- **Yield questions without the disclaimer (T5, three tiers).** The disclaimer classifier only asked for it when a yield was for a specific property. It now asks for it on any yield or return question, for a location, region, property type or property, as manual 4.2 requires. No question marked "disclaimer forbidden" in the bank asks about yield.
- **REID Base Member given bedroom and tenure figures (T2, T4).** Tom confirmed the paid split in config/tiers.json: REID Base Member has location-level headline data; REID Base Team adds bedroom, tenure and segment breakdowns; REID Base Enterprise adds contract type, management type, period and up to 5 property records. paidDepthEnforced is now true, so D1 stops and regenerates a reply that goes beyond the plan. Run over all 83 REID Base Member and Team replies in the eval baselines, the check flags 7 sentences, all real leaks, and no false positives.

**Superseded the same day (DEV-14, Tom, 15 December 2026):** instead of confirming the split, every paid plan now has full data access (location, bedroom, tenure, segment, contract type, management type, period), live data and up to 5 property records. Paid plans differ only in the number of users and the chat modes included, and never receive upgrade prompts; another mode is named only when the question calls for it. The plan chip is for Member (free) only. Conversation memory is 30 recent conversations for every paid plan, and every paid plan gets an AI profile summary. T2 and T4 expectations and the grader's tier table were updated to the new rule.

## v2.6: sample confidence with regional context (approved by Tom, 15 December 2026)

Tom confirmed the sample thresholds (config/checks.json minSample): fewer than 10 records, no location figure; fewer than 30, the location figure with regional context. For a question about one REID neighbourhood, the code takes the smallest sample in the query rows (n for sales; properties per month for rentals). Below 30 it rewrites the location filter in the same query to the neighbourhood's REID region, runs it, and passes both data sets to the model, labelled, with a [SAMPLE CHECK] instruction. Below 10 the location rows are withheld. The confidence scoring in prompts/shared/data-path-sql.md follows the same thresholds. If the filter cannot be rewritten safely (comparisons, IN lists), no context is added.

Neighbour groups (config/neighbours.json, not used by code yet) are built only for locations with fewer than 30 records, and never for the Other or Non Bali regions (Tom, 15 December 2026). The record counts come from this query, run through Lovable:

```sql
SELECT COALESCE(p.location, r.location) AS location,
       COALESCE(p.region, r.region) AS region,
       p.active_listings_6m, p.sold_12m, r.rental_properties_per_month
FROM (
  SELECT location, region,
    COUNT(*) FILTER (WHERE TO_DATE(scrape_date, 'Mon/YY') >= (SELECT MAX(TO_DATE(scrape_date, 'Mon/YY')) FROM reid_properties) - INTERVAL '5 months') AS active_listings_6m,
    COUNT(*) FILTER (WHERE availability = 'Sold' AND COALESCE(sold_date, '') <> '' AND TO_DATE(NULLIF(sold_date, ''), 'Mon/YY') >= (SELECT MAX(TO_DATE(NULLIF(sold_date, ''), 'Mon/YY')) FROM reid_properties) - INTERVAL '11 months') AS sold_12m
  FROM reid_properties GROUP BY location, region
) p
FULL JOIN (
  SELECT location, MAX(region) AS region, ROUND(SUM(count)::numeric / NULLIF(COUNT(DISTINCT date), 0)) AS rental_properties_per_month
  FROM reid_rentals
  WHERE TO_DATE(date, 'Mon/YY') >= (SELECT MAX(TO_DATE(date, 'Mon/YY')) FROM reid_rentals) - INTERVAL '11 months'
  GROUP BY location
) r ON r.location = p.location
WHERE COALESCE(p.region, r.region) NOT IN ('Other', 'Non Bali')
ORDER BY 2, 1;
```

A location qualifies for a neighbour group if any of the three counts is below 30.

Locations in the Other region (for example Munduk, Amed, Lovina) get no figures: the reply says REID's data there is too limited for a reliable read and offers the REID data team (code: coverageNote in reid-v4/sample.ts).

## v2.7: neighbour groups (15 December 2026, branch only)

- `config/neighbours.json`: 32 locations under 30 records on any count, from Lovable's counts. Keramas, Saba and Balian have no useful neighbour and use the region. Tom: blend every group, including those where one large neighbour holds most of the records.
- When a single named location is below 30, `sample.ts` runs the model's query for the location and its neighbours together and the reply gives that figure labelled "A, B and C combined", then the region. Below 10 the location's own figure is still withheld.
- Not yet tested live. Needs Tom's approval to push and a Lovable redeploy of reid-chat-v2.

## v2.8: empty results (15 December 2026, branch only)

- Live test of v2.7: Kuta 2-bed returned no rows, so the reply took the sql_failed path and quoted written market intelligence without saying the data was missing. An empty result (no error) for one named REID location now counts as zero records: the combined and regional queries run, and the reply goes down the data path.
- Found in the same test: `reid_response_checks` does not exist on the live database, so check results only reach the function logs. The migration needs applying before the v2 flag goes on.

## v2.9: no financial disclaimer (Tom, 15 December 2026, DEV-15)

- "REID provides market intelligence, not financial advice." is removed from every reply in every mode. The only disclaimer kept is the regulatory note ("REID recommends seeking professional legal and property advice for all property-related transactions.") on legal, licensing, ownership, zoning, compliance and development questions.
- Prompts: DEV-15 deviations in extract-prompts.mjs (master, self-review, all four modes, entry prompts); component-rules.md edited directly.
- Code: the disclaimer classifier call is gone (one fewer model call per reply). A4 now removes any disclaimer the model writes.
- Evals: every question is now `disclaimer: "forbidden"`; grader G3 fails any financial disclaimer.
- The no-advice rule (A3, G3) is unchanged.

## v2.10: hedged licensing requirements (Tom, 15 December 2026, DEV-16)

- The v2.9 test reply to "Do I need a licence to rent my villa on Airbnb?" listed the licences and building approvals the user needed ("you generally require a NIB", "the property itself must have the correct building approvals"). A3 caught only fixed phrases such as "you must".
- A3 now also catches: "you (generally/will/would) need or require" followed by a licence, permit, NIB, PBG, SLF, registration or approval; "to lawfully/legally ..."; a property, business or company that "must have, hold, file, be located, be compliant ..."; and "must be registered/licensed/approved/tax-compliant".
- Scanned against every past eval reply: 6 newly caught sentences, all genuine legal direction in legal questions (Q7.4-02, Q7.4-05, Q7.4-09). Two non-legal false positives ("the property must demonstrate a stronger rental performance") were designed out.
- Master prompt (DEV-16): never list the licences, permits, registrations or approvals the user or their property needs, however hedged.

## v2.11: naming licences is fine (Tom, 15 December 2026)

- v2.10 test: the model rephrased around the patterns ("standard market practice involves registering a NIB", "the land must be situated in a zone"). Tom decided naming what is commonly involved (NIB, PBG and SLF, zoning, HGB) is fine as market information; telling the user what they must do, however hedged, is not, and so is naming which structure or route to take.
- DEV-16 reworded to that. A3 keeps the user-directed patterns ("you generally require a licence", "to lawfully rent, you") and drops the third-person ones ("the property must be located", "must be registered").
- Also in v2.11: "How has occupancy changed in Uluwatu this year?" was answered with 2025 months. The SQL generator is never told the date, so "this year" defaulted to the model's assumption. reid-chat-v2 now adds a RELATIVE PERIODS rule to the SQL prompt: relative periods anchor to the latest date in the table, never a literal year the user did not name. The live chat-* functions share ANALYTICAL_SQL_PROMPT and are unchanged.

## v2.12: general-knowledge label (Tom, 15 December 2026, DEV-17)

- The v2.11 PT PMA reply quoted a 10 billion IDR minimum capital, two shareholders and HGB terms from the model's general knowledge, with nothing to say they were not REID data. The chat does not search the web, so a real citation is not available; an invented one would be worse than none.
- Master prompt (DEV-17): figures from the data blocks and REID's market research need no label; any other figure or specific fact (capital requirements, shareholder rules, title terms, visa rules, regulation dates) opens with "As general information rather than REID data," and must be one the model is confident is current. Never invent a source or regulation number. Tax rates stay excluded (manual 3.4, A3).
- New live check A5: where a sentence states such a legal figure without the label, the code adds it at the start of the sentence (after any list marker or bold lead) and logs A5 as fixed. Over 787 past eval replies it labels 14 sentences, all general-knowledge legal facts in legal questions.
- v2.13 (Tom, same day): the label appears once per paragraph, on the first sentence that needs it, and covers the rest of that paragraph. A repeat label the model writes later in the same paragraph is removed. Each bullet is its own paragraph and keeps its own label. Checked on the live v2.12 PT PMA reply: the doubled label in its second paragraph is removed.

## v2.14: fixes from the v2.13 test (15 December 2026)

- Misformed components: the HGB reply wrote its follow-up chips as a "reid-visual" line followed by a ```json fence, which would show the user raw JSON (2 of 800 past replies). The checks now repair it to a ```reid-visual fence, in the finished reply and while streaming; a partial "reid-visual" at the start of a line is held until it can be read. Streaming all 774 past replies in 1-character chunks gives the same output as 500-character chunks.
- A5 label: after the label, an ordinary first word is lowercased ("Meeting" to "meeting") while names and acronyms keep their capitals; "30-year" and "extended" or "renewable" terms are now caught.

## v2.15: prompts from manual v4.1 (Tom, 17 December 2026)

- The prompt extraction now reads `docs/reid/manual-v4.1.md`. Only master, the Data Analyst mode and self-review change; Sales, Marketing and Portfolio are word for word as before. `manual-v4.0.md` stays in the repo for reference.
- New in the prompt: an informed, evidence-based view matched to the question, with mild judgements ("compelling", "defensive", "stretched") allowed when the evidence is shown; the view woven through the answer; about one phone screen; P25 to P75 ranges where the data has them; a table, chart or metric strip in every reply with REID figures.
- Retired deviations, now in the v4.1 text itself: DEV-1, DEV-2 and eight DEV-15 disclaimer removals. DEV-8 carried forward with Tom's revision: the ban on steers stays ("the stronger play", "focus on", "position the project at", which area or type to choose, when to act); "the data points to" and "a defensible price" dropped. DEV-9 matches it.
- Held until built in code: projections (DEV-18, phase 2; forward-looking questions get history, trend and "REID does not project yet") and fair value ranges (DEV-19, until D12 computes them from comparable sales).
- Live check A3: "the data points to" and "a defensible price" no longer flagged (Tom, 17 December 2026), to match the prompt.
- The grader now cites manual v4.1. The eval questions are still built from v4.0 (no DA6 yet); rebuild them before the next full eval.
