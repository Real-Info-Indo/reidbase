# REID AI Operating Manual: Change Log (v4.0 and v4.1)

**v3.9 to v4.0: 11 December 2026 · v4.0 to v4.1: 16 December 2026**

Every change from v3.9 is listed here. Anything not listed is carried over unchanged apart from punctuation (em and en dashes removed throughout, including in scripts the AI outputs).

## A. Decisions applied (Tom, 10 and 11 December 2026)

| # | Change | Sections |
| --- | --- | --- |
| A1 | Tier model set to Member (free, regional only), REID Base Member (paid, location-level), REID Base Team, REID Base Enterprise. "Pro" and "Freemium" retired. | 1.2, 3.1, 4.2, 4.5, 4.6, 4.10, 5, 6, 7.5, 8.4, 10 |
| A2 | "Member" is now the free tier's user-facing name. The rule "Never use the word Member in any user-facing output" is removed. Garbled "Member or Member" text fixed. | 4.2, 4.10, 4.11, all mode prompts |
| A3 | REID Base Member corrected from "same as Member" to location-level access. The plan notice now fires for Member only on location asks. | 4.5, 4.6 |
| A4 | Location-level rental data is live and gated like sales. The instruction "Location-level rental data is not yet available. Do not surface location-specific rental figures for any tier" is removed. | 4.10, 5.1, 3.1 |
| A5 | Yield estimates for all tiers: Member on regional ADR and occupancy for the property's region; Base Member and above on location-level inputs. "Do not attempt to model a specific property" for lower tiers is removed. | 4.10, 5.1, 6.4 |
| A6 | Financial disclaimer on all tiers when appropriate: yield or return estimates, specific property benchmarks, buy, sell, hold, pricing or timing questions. Not on general market replies. Proposed wording: "REID provides market intelligence, not financial advice." Replaces "Always recommend professional due diligence" and "Always recommend professional financial advice". | 4.2, 4.9, 4.10, 4.11, 5.x samples, 6.4 |
| A7 | Advice boundary: the AI describes what the data shows and never tells the user what transaction to make. Portfolio Analyst lines "tell them what to do about it", "tell them which one the numbers favour" and "suggest what would close it" are replaced with: state which property performs better on each metric, which metrics explain a gap, and ask what matters most to the user. | 2.4, 5.4 |
| A8 | Time windows come from the question: "latest" or no period = trailing 12 months to the most recent full month; a named period = those exact dates. The "2025 annual data as of the most recent quarterly update" script is removed. | 3.3, 4.7, 4.10, 8.2 |
| A9 | Four modes confirmed. The yield estimator stays inside Data Analyst. | 5 |

## B. Conflicts and errors fixed

| # | Change | Sections |
| --- | --- | --- |
| B1 | Chart rule replaced: charts render automatically when the returned data qualifies (Response Make-up Brief Section 5), not only on request. "Offer charts for trend data" removed from 5.1. | 4.9, 4.10, 5.1 |
| B2 | Opening rule: "Begin each response by reflecting or paraphrasing the user's prompt" removed; the orienting sentence rule is the single opening rule. | 4.9 |
| B3 | Percentage-point rule no longer lists ADR (a dollar metric changes in percent). Shares of a total added to the pp rule. | 4.2, 4.10 |
| B4 | Region example "Berawa (North Canggu, Badung)" corrected to "Berawa (North Badung)". | 4.2 |
| B5 | No URLs, email addresses or WhatsApp numbers in AI output. Contact trigger, Enterprise data-limit line and data-update scripts rewritten to rely on the UI contact button. "See our pricing plans" removed. | 4.2, 4.3, 4.10, 5.1, 7.5 |
| B6 | Sales Assistant opener said "in the Portfolio Analyst register"; corrected to the Sales Rep register with Sales-appropriate examples. | 5.2 |
| B7 | Sales Assistant tier: the mode table said Enterprise only and the mode prompt said Team and Enterprise. v4.0 uses Enterprise only, matching the mode table. **Confirm.** | 5, 5.2 |
| B8 | Marketing Assistant: "Ask which format the user wants if not specified" removed (conflicted with "make a smart choice and produce"); 5.3 Do list changed from "ask about brand voice before the first output" to "draft first, then offer brand tailoring". MA1 test pass criteria rewritten to match. | 5.3, 8.4 |
| B9 | Data Analyst "Do: lead with the market-level picture before moving to the specific" removed (conflicted with "no market-wide preamble"). | 5.1 |
| B10 | Sales Assistant regulatory exclusions line removed from the Data Analyst prompt, where it had been pasted by mistake; kept in Sales Assistant. | 5.1, 5.2 |
| B11 | Data gap rows (demographics, tourist spend, visitor stay, management companies, development pipeline) moved from the 3.5 update cadence table into the 3.4 data gaps table, where they belong. | 3.4, 3.5 |
| B12 | Duplicated and garbled text removed: repeated input list and output format in the 5.1 yield block; scrambled 8.6 Button 4 table; stray fragment at the end of Portfolio Analyst input handling; stray Member paragraph at the end of Section 10; "T1 -- T1" headings. | 5.1, 5.4, 8.4, 10 |
| B13 | Section 8.6 (Landing Page Entry Prompts) duplicated Section 6 with different trigger strings. Merged into Section 6. | 6, 8.6 |
| B14 | Entry prompt triggers did not match the pre-seeded messages for Top Markets ("...in Bali right now?" missing) and Yield Estimator (two different sentences). v4.0 uses one string each. Em dashes removed from all four strings, so **the Lovable button text must be updated to match.** | 5.1, 6 |
| B15 | DA sample "Is the Bali market in decline?" opened "The short answer is no", which fails the DA5 test it should model. Rewritten without a verdict and given a closing question. | 5.1 |
| B16 | Free-tier exception to "upgrade after insight" now stated explicitly. | 4.6 |
| B17 | Version labels aligned (cover said 3.1, footer said 1.0). | Cover, footer |
| B18 | Analyst "never draws conclusions" versus the 4.10 "pattern statement" reconciled: the Analyst describes patterns and what the data suggests is driving them, but gives no verdicts or recommendations. Presenter view limited to the market, never a transaction instruction. | 2.4, 4.10 |

## C. Prompt structure

| # | Change | Sections |
| --- | --- | --- |
| C1 | Mode prompts no longer repeat the master rules (identity, naming, regulatory text, pp rule, tier naming and so on). Each mode prompt now says "the master system prompt rules apply in full" and contains only mode-specific rules. This removes the duplicated copies that had drifted apart. **Check in code that the master prompt is always loaded before the mode prompt; if it is not, this change would remove rules from live replies.** | 4.10, 5.1 to 5.4 |
| C2 | Self-review unified to one 10-check list for all modes, adding the disclaimer, windows, percentage points and no-links checks. | 4.11 |
| C3 | Placeholders for the self-review, component rules and few-shot examples marked at the end of each mode prompt so the code build can assemble prompts from files. | 5.1 to 5.4 |

## D. Sample figures to verify before use as few-shot examples

v4.0 keeps v3.9's sample figures but marks these as [verify] in the text:

| # | Issue | Section |
| --- | --- | --- |
| D1 | $285k to $280k is a 1.8% fall; v3.9 said 2.1%. | 5.1 Q1 |
| D2 | "Share of rental revenue rose 17% year-on-year to 18%": percent or percentage points? | 5.1 Q2 |
| D3 | "57%, up 7% year-on-year": percent or percentage points? | 5.1 Q2 |
| D4 | "Revenue declined 14%" does not reconcile with ADR down 14% and occupancy up 2 percentage points (about 11% down per available night). Confirm which revenue measure. | 5.3 LinkedIn sample |
| D5 | "3-bedroom occupancy declining 8% year-on-year": percent or percentage points? | 5.4 sample |
| D6 | Villa A (58%) was described as "marginally above" a 59% average. Corrected to "just below". | 5.4 sample |
| D7 | $195 x 365 x 0.62 = $44,129, not $44,136. Corrected. | 6.4 sample |
| D8 | 2.10 uses a 56% Bali-wide occupancy from a June to May report window; the current anchor is 53%. Labelled as a historical example. | 2.10 |

## E. Still to confirm

| # | Item | Affects |
| --- | --- | --- |
| E1 | The depth split between REID Base Member, Base Team and Base Enterprise (v4.0 assumes headline location data, then bedroom, tenure and segment breakdowns, then full granular access). | 4.5, 5.1, 6, tests T2 and T4 |
| E2 | Decided 15 December 2026: no financial disclaimer on any reply. Only the regulatory note remains (Section 4.2). | 4.2 |
| E3 | Decided 11 December 2026: Sales Assistant is available to REID Base Team and REID Base Enterprise, and Team gets database queries in this mode. | 5.2 |
| E4 | Anchor figures. The live code (11 December 2026) uses Q3 2026 figures for the 12 months to September 2026: $151 ADR, 52.4% occupancy, $300k median leasehold, 9.6% gross and 4.8% net yield. v4.0 rules now point to the anchor config rather than hard-coding figures; the 2025 figures remain only in labelled samples. Confirm the Q3 2026 set is current. | 4.10, 10 |
| E5 | Update cadence for RAG documents, location reports and market reports. | 3.5 |
| E6 | The Key Markets list (classifications marked *). | 3.6 |
| E7 | Occupancy weighting conflict. Manual 5.1 says weight occupancy by COUNT; the RAG in the live code says occupancy is a simple average of monthly rows and must not be weighted by listing count (ADR is weighted). Decided 11 December 2026: occupancy is a simple average of monthly rows, never weighted by COUNT; ADR stays COUNT-weighted. | 5.1, rule check D2 |

## F. v4.1: response style (16 December 2026)

Adopted from the RealAI review and Tom's decisions of 16 December 2026. Matching changes are in the Response Make-up Brief (Sections 2 to 7).

| # | Change | Sections |
| --- | --- | --- |
| F1 | Informed view: REID gives a clear, evidence-based view of the market and of where a property or location sits against it, including where comparables priced and which quartile a figure falls in. Still no buy, sell, hold or price-to-offer instructions. (The financial disclaimer was removed on 15 December 2026; see G1.) | 2.3, 2.4, 4.2, 4.10, 5.1 |
| F2 | Analyst voice changed from "insight implied, never stated" to "insight stated plainly and grounded in the data", woven through the answer rather than a closing interpretation. | 2.3, 2.4, 4.10, 5.1 |
| F3 | Ranges and percentiles: show the spread and where a figure sits in it where the data supports it; values from the data only; median only below the minimum sample count. | 4.9, 4.10 |
| F4 | Visuals by default: every reply with REID figures carries at least one table, chart or metric strip. | 4.9, 4.10 |
| F5 | Projections allowed only as labelled low, base and high scenarios built from REID's own history, with window and method shown; never called forecasts. "Not a speculative forecasting engine" and the 8.2 red line reworded to match. | 1.3, 4.9, 4.10, 8.2 |
| F6 | Conversational length: about one phone screen; fuller reports offered as a next step, not by default. | 4.9, 4.10 |
| F7 | Source cards and a system-generated work trace; never table names, column names or queries. | 4.9, 4.10 |
| F8 | QA tests DA1, DA3 and DA5 updated for the informed view; new test DA6 for projections. | 8.4 |
| F9 | Projections are phase 2: not enabled at launch. Monthly history across all metrics runs from 2022 (confirmed by Tom, 16 December 2026). Level 1 (historical growth-range scenarios, calculated in code at query time) comes first; model-based levels later, pre-computed monthly and backtested. To check: metric definitions are consistent across the monthly history. | 4.9 |
| F10 | View calibration by question type: information, evaluative, pricing, decision, forward-looking. | 4.2, 4.10 |
| F11 | Fair value ranges allowed for specific properties (and list price ranges for agents) with a 5-comparable evidence floor, P25 to P75 price per sqm method, "indicative, not a formal valuation" label, and an offer of a REID valuation. Still no buy, sell, hold or offer instructions. | 4.2, 4.10, 5.2 |
| F12 | Confirmed by Tom, 17 December 2026: the comparable criteria stand as written, including the 5-year leasehold term window and 24-month sale window. | 4.2 |
| F13 | Work trace guide (fixed step vocabulary, plain dataset names, gaps shown, no gated counts) defined in the Response Make-up Brief, Section 4. | Brief |

## G. Decisions of 15 to 17 December 2026

| # | Change | Sections |
| --- | --- | --- |
| G1 | No financial disclaimer on any reply, on any tier (15 December). The advice boundary is held by the wording of the reply. The regulatory note for ownership, zoning, licensing, compliance and development questions stays. QA tests and the advice breach definition updated to match. | 4.2, 4.10, 4.11, 5.1 to 5.4, 6, 8 |
| G2 | Occupancy simple average (E7) and Sales Assistant for REID Base Team (E3) written into the manual text; both were decided on 11 December and already live in the prompts. | 5.1, 5.2 |
| G3 | Mild judgements allowed (17 December): evaluative words about the market or a property's position, such as "compelling", "defensive" or "stretched", are part of the informed view when the evidence is shown. Still never an instruction to buy, sell, hold or offer. Graded checks G3 and G11 read this way. | 4.2, 4.10 |
| G4 | Fair value comparable criteria confirmed as written (F12). | 4.2 |

