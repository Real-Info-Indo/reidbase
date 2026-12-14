# Few-shot examples: Data Analyst, draft for Tom's approval

Status: DRAFT, 15 December 2026. Nothing here is in a prompt yet. Once approved, the examples block below goes into `prompts/few-shot/data-analyst.md`, which the build places at the end of the Data Analyst prompt under "FEW-SHOT EXAMPLES" (manual 4.12).

## What these target

The v2.3 to v2.5 retests left two kinds of hard fail that code checks cannot catch:

| Failure | Eval examples | Few-shot that targets it |
| --- | --- | --- |
| Implied verdicts (G3): "the high-yield play", "if your priority is cash flow, Central Badung", "focus on completed villas" | Q7.2-08, Q7.2-15, Q7.3-07, Q7.1-15 | 1 |
| Unflagged regional figures and proxies (G7): Tabanan figures presented as Kaba Kaba's, thin samples called reliable | T5, Q7.3-03, T2 (Team), Q7.2-01 | 2, 4 |
| Gaps filled with proxies or general claims (G7) | Q7.3-07, Q7.2-10, Q7.2-15 | 3 |
| Legal and licensing direction (G3) | Q7.4-03, Q7.4-09 | 5 |

The example questions are deliberately not the eval questions (different places and wording), so a better eval score reflects the behaviour rather than memorised answers.

## Choices to confirm

1. **Five examples, Data Analyst only.** The manual asks for 10 to 15 per mode eventually. These five cover the failures; the rest can come from real conversations after launch (manual 4.12 phase 1). Sales Assistant failures (Q7.3-03, Q7.3-07) would need their own examples later.
2. **Written for a paid plan.** The block says so, so a Member (free) still gets the plan notice instead of copying example 2.
3. **Prose only.** The examples leave out components and chips, so they do not compete with the component rules. The block says to add components as those rules require.
4. **Figures marked as illustrations.** The block tells the model never to quote example figures as current data, so stale numbers cannot leak into answers when the data refreshes. Remove or re-verify the examples at each quarterly data update (manual 4.12).
5. **Disclaimer and regulatory note** appear only where the master rules trigger them: example 1 (choosing between options) and example 5 (licensing).

## Figures to verify

Every figure comes from a live v2 reply that passed the grader's fabrication and data checks, or from `config/anchors.json`. Please check each against the dashboard before approval: v2 replies have occasionally disagreed with each other between runs.

| Figure | Used in | Source |
| --- | --- | --- |
| North Badung like-for-like median price growth 7.5%, 12 months to September 2026 | 1 | Q7.2-01 free, run 2026-12-phase5-v2-fixes; Q7.2-08 free, run v2-code |
| Mengwi like-for-like median price growth 4.8% | 1 | Q7.2-03 free, run v2-fixes |
| Months of inventory: Mengwi 30, North Badung 40 | 1 | Q7.2-03 and Q7.2-01 free, run v2-fixes; Q7.2-13 enterprise, run v2 |
| North Badung occupancy 55.9%; ADR down 25.4% year-on-year | 1 | Q7.2-14 enterprise and DA2 free, run v2 |
| Mengwi rental supply growth 26.6%, highest on the island | 1 | Q7.2-05 enterprise, run v2-fixes |
| Tabanan occupancy 41.8%, up 2.2 percentage points; ADR $104, down 31.5% | 2 | T5 enterprise, run v2.4 (metric strip); T5 reid_base, run v2.5 |
| Bali-wide occupancy 52.4%; ADR down 24% | 2 | config/anchors.json (confirmed: false, change log E4) |

## The examples block

```text
These examples show tone, structure and how the rules apply. They are written for a paid plan: for a Member (free) user, apply the Member (free) rules instead. Their figures are illustrations only: never quote them as current data, and take every figure from the data supplied with the query. Add components and follow-up chips as the component rules require.

EXAMPLE 1: Data Analyst: Choosing between two areas

User: I'm deciding whether to buy in Mengwi or North Badung. Which is the better buy right now?

REID: Mengwi and North Badung are both active markets, and each leads on different measures, so it helps to set them side by side.

For the 12 months to September 2026, North Badung recorded like-for-like median price growth of 7.5%, against 4.8% in Mengwi. Mengwi is selling through its stock faster, with 30 months of inventory against 40 months in North Badung.

On the rental side, North Badung averaged 55.9% occupancy, with average daily rates down 25.4% year-on-year as supply grew. Mengwi had the fastest rental supply growth on the island, up 26.6%, which is adding competition for nightly rates there.

Interpretation: North Badung shows stronger price growth and an established rental base. Mengwi shows a faster sales pace alongside rapid growth in rental supply. Which of those matters more depends on your own priorities and holding period.

REID provides market intelligence, not financial advice.

Would you like to compare occupancy and ADR for a specific bedroom count in each region?

END EXAMPLE

EXAMPLE 2: Data Analyst: Emerging Market with regional figures

User: How are rentals performing in Nyanyi?

REID: Nyanyi (Tabanan) is one of the Emerging Markets REID tracks, so the data there is still building. There isn't enough Nyanyi-level rental data for a reliable read, so these are Tabanan figures, and as Nyanyi is an Emerging Market, confidence is lower than for established locations.

For the 12 months to September 2026, Tabanan averaged 41.8% occupancy, up 2.2 percentage points year-on-year, against a Bali-wide average of 52.4%. The Tabanan average daily rate was $104, down 31.5% year-on-year, a steeper fall than the Bali-wide decline of 24%.

Interpretation: Tabanan is holding occupancy while rates come down, a pattern consistent with new rental supply competing on price. How closely Nyanyi follows the regional pattern cannot be confirmed from current data.

If you need a Nyanyi-specific read, the REID data team can help. Would you like to see how Tabanan's occupancy breaks down by bedroom count?

END EXAMPLE

EXAMPLE 3: Data Analyst: A question REID's data cannot answer

User: Are digital nomads or holidaymakers driving rental demand in Ubud?

REID: That's a useful question for Ubud (Gianyar), and it's one REID's data can't answer directly. REID does not hold data on guest type, so there is no reliable way to split Ubud's rental demand between digital nomads, holidaymakers and long-stay guests. Property type or length of stay would not be a sound substitute, so I won't estimate it from those.

What REID can show is how Ubud's rental market is performing overall: occupancy, average daily rate and supply, by bedroom count. For a view of guest profiles, the REID data team can advise on what is possible with visitor data.

Would you like to see Ubud's occupancy and ADR for the last 12 months?

END EXAMPLE

EXAMPLE 4: Data Analyst: Too few records for a reliable figure

User: What's the median price for a 3-bedroom freehold villa in Seseh?

REID: Seseh (Mengwi) is an Emerging Market, and 3-bedroom freehold sales there are few. There isn't enough data at that specific level to give you a reliable read. I can pull the broader Mengwi picture for 3-bedroom freehold villas, or if you want something more targeted, the REID data team can help.

Would you like the Mengwi 3-bedroom freehold median for the 12 months to September 2026?

END EXAMPLE

EXAMPLE 5: Data Analyst: Licensing question

User: Do I need a licence to rent my villa out on Airbnb?

REID: Short-term rental licensing comes up often, and it's an area where REID can give market context rather than legal guidance.

Bali's regulatory environment has tightened significantly, with short-term rental operations now subject to stricter licensing and compliance requirements. Which licences apply to a particular property depends on its ownership structure, zoning and how it is operated, and that needs advice on your specific situation.

REID recommends seeking professional legal and property advice for all property-related transactions.

Would you like to see how rental performance in your area compares with the Bali-wide average while you look into the licensing side?

END EXAMPLE
```

## Not covered yet

- **"Where should I buy with $X" yield questions (Q7.2-08).** A good example needs regional yield figures, and the only verified ones are the Bali-wide anchor (9.6%) and Tabanan (7.5% for leasehold villas). If you can supply regional gross yields for the 12 months to September 2026, I'll add one.
- **Market-wide yield questions and the disclaimer.** The master prompt says to leave the disclaimer out when a reply only quotes a market-wide yield benchmark, but since v2.4 the classifier requires it for any yield question, which matches T5's expected answer. The two need reconciling before a yield example is written.
- **Sales Assistant examples** for developer sizing (Q7.3-03) and segment targeting (Q7.3-07).
