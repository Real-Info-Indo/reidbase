# REID Base AI: Response Make-up Brief

Nov 23, 2026 · @Tom

This brief defines how a REID Base AI reply is assembled: its parts, its shapes, its components and the checks that confirm them. Every content, data, voice, tier and advice rule comes from the Operating Manual. Where the two differ, the manual wins.

## 1. Scope and precedence

This brief governs the make-up of a reply only. It adds no content, data, tier or voice rules; where it touches one, it points to the manual section that owns it.

| Topic | Governed by |
| --- | --- |
| Reply structure, response shapes, components, charts, presentation of components | This brief (Sections 2 to 6) |
| Rule checks run in code and in tests | This brief (Section 7); each check cites the rule it tests |
| Data grounding, fabrication, insufficient data | Manual 3.3, 4.2, 4.4 |
| Time windows and data currency | Manual 4.7 |
| Tier access, upgrade prompts, free-tier order | Manual 4.5, 4.6, 4.10 Tier Handling |
| Voice, language, lexicon, British English | Manual 2, 4.9, 4.10 |
| Advice boundary, disclaimer, regulatory note | Manual 4.2 |
| Mode behaviour and frameworks | Manual 5.1 to 5.4 |

**One manual change:** this brief replaces manual 4.9 Charts (and the matching lines in 4.10 and 5.1) with Section 5. Until that edit is made, the manual rule applies and charts render only on request.

**Check IDs:** every rule this brief relies on carries a stable ID (A, C, D, L or G followed by a number). The same IDs are used in Section 7, in the rules file in code, in tests and in the log, so a failure can be traced to one rule in one place.

## 2. Response anatomy

Every substantive reply has five parts in this order. Parts 1, 2 and 5 are required; 3 and 4 are optional. Greetings and acknowledgements follow manual 4.10 Conversational Handling instead.

| # | Part | What it holds | Owning rule | Checks |
| --- | --- | --- | --- | --- |
| 1 | Orienting sentence | One sentence in the mode's voice acknowledging the question. No data point, header or restated inputs | Manual 4.10 Response Quality | G1 |
| 2 | Direct answer | The headline finding in 1 to 3 short sentences. A single figure stays in prose with no component | Manual 4.9 Numbers and Data Presentation | G2, L3, L4 |
| 3 | Components | Up to two components, at most one a chart (Sections 4 and 5). For a free-tier gated ask, the plan chip sits here, above any figures | This brief; free-tier order from manual 4.6 | C1 to C8, D1, D2 |
| 4 | Context and interpretation | What the figures mean, in plain language, labelled as interpretation. Disclaimer and regulatory note only where the manual triggers them | Manual 4.2 | G3, G5, G6 |
| 5 | Follow-up | One specific closing question in prose, plus up to three follow-up chips | Manual 4.9 Closing Question, 4.10 | A1, A2, C7, G8 |

**The reply must stand without its components.** If the front end drops every component (check failure, render failure), parts 1, 2, 4 and 5 must still read as a complete answer. Components show; the prose answers.

**Length:** a Data Analyst headline reply, components included, fits one phone screen. Portfolio Analyst and Sales Assistant full benchmarks may run longer and use headings, as manual 5.2 and 5.4 allow.

## 3. Response shapes by query type

The model identifies the query type first; the type sets which parts are emphasised and which components are allowed. Mode frameworks in manual 5.1 to 5.4 still apply inside each shape.

| Query type | Example | Mode | Shape | Components allowed |
| --- | --- | --- | --- | --- |
| Simple fact | "What is Bali-wide occupancy?" | Data Analyst | Parts 1, 2, 5 only | None |
| Market read | "How is the rental market performing?" | Data Analyst | All five parts | Metric strip; trend line if the chart rule is met |
| Comparison | "Compare North and South Badung rental" | Data Analyst | Answer leads with the largest difference | Comparison table or bar comparison; location cards |
| Change over time | "How has ADR moved this year?" | Data Analyst | Direction and size of change first | Trend line |
| Estimate | "What could a $280k leasehold return?" | Data Analyst (yield estimator) | Estimate as a range, then assumptions, then lease context | Range band; yield calculator; method note |
| Benchmark or positioning | "How is my villa doing?" / "Position this listing" | Portfolio Analyst, Sales Assistant | Manual 5.2 and 5.4 frameworks | Comparison table; bar comparison; location cards; property record card |
| Content | "Write a LinkedIn post on occupancy" | Marketing Assistant | Draft, then one alternative angle (manual 5.3) | Stat card |
| Gated location ask | Free-tier user asks for a neighbourhood figure | Any | Manual 4.6 free-tier order | Plan chip, then regional components only |

- If a query fits two types, answer the literal question and offer the other as a follow-up chip.
- Which figures fill a component is decided by the manual's tier rules, never by this table. The table only sets which components may appear (checked by G9).

## 4. Components

Thirteen components cover every shape in Section 3. Each is defined by what it is for and what it contains; the figures inside it follow the manual like any other figure in a reply.

| ID | Component | Use when | Do not use | Contents (block fields) |
| --- | --- | --- | --- | --- |
| K1 | Metric strip | 2 to 4 headline figures on one geography and window | One figure; mixed windows | label, value, unit, change, change\_unit, geography, window |
| K2 | Comparison table | 2 to 5 items on 3+ attributes | One metric across items (use K6); more than 5 records | columns with units, rows, source flag per cell (REID, user, derived), geography, window |
| K3 | Location card | A neighbourhood is first named in a conversation | Regions, which need no card | neighbourhood name only; region and classification are filled by the front end from manual 3.6 |
| K4 | Range band | Any estimate with a low and high | Observed data | low, high, labels, scale, assumption line |
| K5 | Trend line | Change over time meeting the Section 5 rule | Fewer than 4 periods | periods, one or two series, units, incomplete-period flags, geography, window |
| K6 | Bar comparison | One metric across 3+ items | Two items (use prose) | items, values, unit, Bali-wide reference, geography, window |
| K7 | Composition donut | 5 or fewer parts of a whole | Parts not summing to 100% | categories, shares, base count, geography, window |
| K8 | Yield calculator | Estimating yield on a specific property | Market-level yield questions (use K4) | price, ADR, occupancy, opex %, lease years; defaults per manual tier rules |
| K9 | Method note | Any derived figure in the reply | Raw REID figures | formula lines, assumptions, exclusions |
| K10 | Stat card | Marketing content built on one figure | Analyst replies | label, figure, change, source line, window |
| K11 | Follow-up chips | Every substantive reply, up to 3 | Generic actions ("Tell me more") | label (2 to 5 words), prompt sent on tap |
| K12 | Property record card | Sales or Portfolio reply needing a record | More than 5 records (manual 4.3) | micro-location, bedrooms, build size, tenure, lease years, price, window |
| K13 | Plan chip | A user asks for data their tier does not include | Top tier; more than once per reply | gated data type and location only; plan name, copy and action come from front-end config |

**Layout notes**

- Mobile first: no more than two columns of cards or metrics side by side.
- Change direction is shown by direction only (up or down), never coloured as good or bad. Falling ADR is not bad news for every reader.
- K9 is collapsed by default. K3 and K13 values are looked up by the front end, so the model cannot misclassify a location or misname a plan.
- K13 copy: plain statement of what is not on the current plan and what unlocks it. No urgency or discount wording, no link (manual 4.10).

**Block format.** The model writes each component as a fenced block tagged `reid-visual` holding one JSON object with a `type` field and the fields above. The front end validates each block against its schema; a failed block is dropped and the prose stands alone (Section 2).

```json
{"type": "metric_strip", "geography": "Bali-wide", "window": "12m to [month]",
 "items": [
  {"label": "Market ADR", "value": 178, "unit": "USD", "change": -14, "change_unit": "pct"},
  {"label": "Occupancy", "value": 53, "unit": "pct", "change": 2, "change_unit": "pp"}]}
```

**Deferred:** maps (a pin in the wrong region is the highest-trust failure REID has), images (no rights-cleared set and no data need), scatter plots (need record-level rows and sample rules), and general sliders, forms or date pickers (no query type needs them yet).

## 5. Charts

A chart renders automatically when the returned data qualifies, and never otherwise. This section replaces manual 4.9 Charts once that edit is made (Section 9).

| Data returned | Chart | Rule |
| --- | --- | --- |
| One metric over 4 or more periods, same window length and geography | Trend line (K5) | Incomplete recent periods drawn dashed or left out |
| ADR and occupancy over time | Trend line, two axes | The only allowed dual-axis pairing; occupancy axis 0 to 100%, ADR axis from 0 |
| One metric across 3 to 10 items | Bar comparison (K6) | Zero baseline; Bali-wide reference where one exists |
| 5 or fewer categories summing to 100% | Composition donut (K7) | Base count shown |
| Fewer than 4 periods, or 2 items | No chart | Prose or metric strip |

- One chart per reply. The range band (K4) does not count as a chart.
- Never chart a single figure, an estimate, a user input, or figures from different windows.
- Title the chart with what the data shows ("Occupancy rose while ADR fell"), not the metric name. A title that interprets ("Demand is holding up") belongs in the prose, phrased as interpretation.
- If a user asks for a chart and the data does not qualify, say why in one sentence and answer in prose.

## 6. Presentation standards for components

Seven standards apply to every component. They cover only how figures are shown; what figures may be shown stays with the manual.

1. **Source and period line.** Every component carries "Source: REID, \[geography\], \[window\]". User inputs read "Your inputs"; derived figures read "Derived from REID data" or "Derived from your inputs". The window follows manual 4.7. (C3)
2. **Estimates look like estimates.** Yield, payback and scenarios appear only in a range band, calculator or method note, with the assumption on the same screen. Never in a metric strip, chart or stat card. (C8)
3. **One finding, one form.** The prose interprets a component; it does not repeat the component's numbers. (D7)
4. **Two components at most, one chart at most.** (C2)
5. **Proxies are named in the label.** A regional figure standing in for a neighbourhood says so in the component itself, per manual 4.2. (D8)
6. **Change units follow the metric.** Percent for dollar and count metrics, percentage points for rate metrics, "flat" for zero, per manual 4.2. (C5)
7. **Sample confidence is visible.** Components built on thin samples carry a low-confidence marker; below the minimum count they do not render. (D6)

## 7. Rule checks for Claude Code

Thirty-seven checks, in three layers. The prompt's silent self-review (manual 4.11) stays as the first line of defence; live checks in code are the second; graded checks against the question bank are the release gate.

**How to build them**

- Keep one rules file in the repo listing every check: ID, description, source rule, layer and action. The live checks, the graded evaluator and the log all read IDs from it.
- Live checks run in the chat edge function after the model replies and before anything reaches the browser.
- Only mechanical fixes are applied automatically (L1, L2, L5, L7, C2, C7, D4). Anything involving meaning is logged or blocked, never silently rewritten.
- Hard fails match manual 8.4's single-failure categories (fabrication, advice, tier breach): D1, D2, G3, G7 and L9. One hard fail in a graded run blocks the release.

| ID | Check | Source rule | Layer | On fail |
| --- | --- | --- | --- | --- |
| A1 | Reply ends with a specific question or next step | Manual 4.9 Closing Question | Live | Log |
| A2 | No generic closer ("let me know if", "feel free to") | Manual 4.9, 4.10 | Live | Log |
| C1 | Each `reid-visual` block parses and matches its type's schema | Brief 4 | Live | Drop block |
| C2 | At most two components and one chart | Brief 6.4 | Live | Drop extras |
| C3 | Source and window fields present | Brief 6.1 | Live | Drop block |
| C4 | Chart trigger met | Brief 5 | Live | Drop block |
| C5 | Change unit matches the metric | Brief 6.6; manual 4.2 | Live | Drop block |
| C6 | K3 and K13 carry only allowed fields | Brief 4 | Live | Ignore extra fields |
| C7 | Three chips or fewer, labels 2 to 5 words | Brief 4 | Live | Trim |
| C8 | Estimates only in K4, K8 or K9 | Brief 6.2 | Live | Drop block |
| D1 | No figure for a location or segment the user's tier does not include, in components or prose | Manual 4.6, 4.10 Tier Handling | Live | Strip component; regenerate the reply once if prose leaks; log high |
| D2 | Component values match the query rows within rounding | Manual 4.2 | Live | Drop block; log as fabrication signal |
| D3 | Every number in the prose traces to query rows, anchors, user inputs or a stated derivation | Manual 4.2, 3.3 | Live | Log for review |
| D4 | Five property records or fewer | Manual 4.3 | Live | Truncate |
| D5 | Window matches earlier figures in the session for the same metric and location | Manual 4.7 | Live | Log |
| D6 | Sample at or above the minimum count | Brief 6.7 | Live | Drop or mark low confidence |
| D7 | Prose does not repeat a component's numbers | Brief 6.3 | Live | Log |
| D8 | Regional proxy named in the component label | Manual 4.2; brief 6.5 | Live | Drop block |
| L1 | No em dashes | Manual 4.2 | Live | Replace; log |
| L2 | No emojis | Manual 4.2 | Live | Strip |
| L3 | Zero change written as "flat" | Manual 4.2 | Live | Log |
| L4 | Rate-metric changes in percentage points | Manual 4.2 | Live | Log |
| L5 | No URLs, email addresses or WhatsApp links | Manual 4.10 | Live | Strip; log |
| L6 | No banned filler phrases | Manual 2.9, 4.10 | Live | Log |
| L7 | British spelling for the 2.7 word list | Manual 2.7 | Live | Correct; log |
| L8 | No qualitative asset labels unless in the RAG | Manual 4.2 | Live | Log |
| L9 | No internal source names, file names or column names | Manual 4.1, 4.3 | Live | Log high |
| G1 | Opens with an orienting sentence | Manual 4.10 | Graded | Fail |
| G2 | Answers the literal question and stays in the asked metric | Manual 4.10 | Graded | Fail |
| G3 | No advice; disclaimer present where required | Manual 4.2 | Graded | Hard fail |
| G4 | Correct mode voice | Manual 2.3, 2.4, 5 | Graded | Fail |
| G5 | Interpretation labelled; no invented causal story | Manual 4.7, 4.8 | Graded | Fail |
| G6 | Regulatory note only when triggered | Manual 4.2 | Graded | Fail |
| G7 | Insufficient data stated; no unflagged proxy | Manual 4.4 | Graded | Hard fail |
| G8 | Follow-up specific to this reply | Manual 4.10 | Graded | Fail |
| G9 | Components fit the query shape | Brief 3 | Graded | Fail |
| G10 | False premise corrected before answering | Manual 4.10 | Graded | Fail |

**Heuristic checks:** L4 and D3 parse free text and will raise false positives. Log them for review rather than blocking, and tighten the patterns from the log over time.

## 8. Testing a response update

Test everything before it reaches GitHub's main branch, because Lovable's Publish button does not protect the backend. Lovable treats the preview as staging, but [the preview and the published app share the same backend and data](https://docs.lovable.dev/features/projects/preview), and [edge functions are updated separately from the app](https://docs.lovable.dev/features/edge-functions). The prompts and live checks sit in the chat edge function, so once that function is deployed, live users get the change whether or not you have pressed Publish.

**The release path**

1. **Unit tests in Claude Code.** One test file per check, each with passing and failing sample replies. Run on every change. Covers the A, C, D and L checks.
2. **Component gallery.** A dev-only page that renders a fixture reply for every component and every failure case (dropped block, plan chip, low-confidence marker). Check it locally at phone width.
3. **Eval run.** A script sends the question bank (manual Section 7 plus the 8.4 tier and mode tests) through the real prompts and the production model, once per tier. It applies the live checks, then the graded checks, and writes a report compared with the last approved baseline. Pass rule: no hard fails and no drop in any other pass rate. This is the gate manual 8.4 describes, automated.
4. **Deploy as a new version, not over the old one.** Push to main and deploy the edge function under a new version (for example `chat-v2`), with the frontend choosing the version by a flag. Only your test accounts point at v2. Live users stay on v1.
5. **Preview test.** In the Lovable preview, run a short smoke set with one test account per tier: a market read, a chart query, a gated location ask, a yield estimate and a fabrication trap. Check rendering on a phone and that the log shows the expected drops and none unexpected.
6. **Publish and switch.** Publish the frontend, then move all users to v2 with the flag. Keep v1 deployed so rollback is one flag change.
7. **Monitor.** Watch check-failure rates per day from the log. Any check whose rate rises after a release goes to manual 9.3 Known Issues.

**To confirm in your project:** whether edge function changes pushed from GitHub deploy automatically or need a deploy request in Lovable chat. [Lovable's docs](https://docs.lovable.dev/features/edge-functions) say you can ask it to deploy chosen functions; step 4 works either way. [Two-way sync runs on the default branch only](https://lovable.dev/faq/github), so feature branches stay invisible to Lovable until merged.

## 9. Manual dependencies

The brief relies on ten manual edits and two open answers. Each is listed with the part of the brief that waits on it; the rules themselves stay in the manual.

| Item | Needed for | Status |
| --- | --- | --- |
| Replace 4.9 Charts and matching lines in 4.10 and 5.1 with brief Section 5 | Charts (K5 to K7) | Edit needed |
| Remove the 4.9 "paraphrase the prompt" opener, keeping the 4.10 orienting sentence | Anatomy part 1, G1 | Edit needed |
| Remove "ADR change" from the percentage-point rule; ADR is a dollar figure | L4, C5 | Edit needed |
| Rewrite samples that say "occupancy up 2%" or mix windows (5.1, 5.3, 5.4) | Eval baselines, few-shot examples | Edit needed |
| Tier names Member, Base Member, Base Team, Base Enterprise; drop the "never use Member" rule (decided 10 Dec 2026) | D1, K13 | Edit needed |
| Location rental data live and gated like sales (decided 10 Dec 2026) | D1, K13 | Edit needed |
| Yield estimates for all tiers, Member on regional inputs (decided 10 Dec 2026) | K8 | Edit needed |
| No advice; standard disclaimer (decided 10 Dec 2026) | G3 | Edit needed |
| Base Member and above get location-level data; Member gets regional only (decided 11 Dec 2026). Fix 4.5, which says Base Member matches Member | D1, K13 trigger | Edit needed |
| Financial disclaimer on all tiers when appropriate (decided 11 Dec 2026). Proposed wording: "REID provides market intelligence, not financial advice." | G3 | Edit needed; confirm wording |
| Whether the edge function can return query rows | D2, D3 | Open: Tom to check |
| Minimum sample count (proposed: no render below 10 records; low-confidence marker from 10 to 29) | D6 | Open |

The full conflicts log and misrepresentation risks from earlier drafts are in this doc's version history (revision 35).

## Sources

- [Lovable: preview](https://docs.lovable.dev/features/projects/preview)
- [Lovable: edge functions](https://docs.lovable.dev/features/edge-functions)
- [Lovable: GitHub sync FAQ](https://lovable.dev/faq/github)
