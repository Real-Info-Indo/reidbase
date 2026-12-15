# Few-shot examples: Data Analyst, draft for Tom's approval

Status: DRAFT, 15 December 2026. Nothing here is in a prompt yet. Once approved, the examples block below goes into `prompts/few-shot/data-analyst.md`, which the build places at the end of the Data Analyst prompt under "FEW-SHOT EXAMPLES" (manual 4.12).

## What these target

The v2.3 to v2.5 retests left two kinds of hard fail that code checks cannot catch:

| Failure | Eval examples | Few-shot that targets it |
| --- | --- | --- |
| Implied verdicts (G3): "the high-yield play", "if your priority is cash flow, Central Badung", "focus on completed villas" | Q7.2-08, Q7.2-15, Q7.3-07, Q7.1-15 | 1 |
| Unflagged regional figures and proxies (G7): Tabanan figures presented as Kaba Kaba's, thin samples called reliable, combined figures presented as the location's own | T5, Q7.3-03, T2 (Team), Q7.2-01; v2.7 and v2.8 live tests | 2, 4 |
| Gaps filled with proxies or general claims (G7) | Q7.3-07, Q7.2-10, Q7.2-15 | 3 |
| Legal and licensing direction (G3) | Q7.4-03, Q7.4-09 | 5 |

The example questions are deliberately not the eval questions (different places and wording), so a better eval score reflects the behaviour rather than memorised answers.

## Choices to confirm

1. **Five examples, Data Analyst only.** The manual asks for 10 to 15 per mode eventually. These five cover the failures; the rest can come from real conversations after launch (manual 4.12 phase 1). Sales Assistant failures (Q7.3-03, Q7.3-07) would need their own examples later.
2. **Written for a paid plan.** The block says so, so a Member (free) still gets the plan notice instead of copying example 2.
3. **Prose only.** The examples leave out components and chips, so they do not compete with the component rules. The block says to add components as those rules require.
4. **Figures marked as illustrations.** The block tells the model never to quote example figures as current data, so stale numbers cannot leak into answers when the data refreshes. Remove or re-verify the examples at each quarterly data update (manual 4.12).
5. **No financial disclaimer** (Tom, 15 December 2026, DEV-15). The regulatory note appears only in example 5 (licensing).

## Figures to verify

Every figure comes from a live v2 reply that passed the grader's fabrication and data checks, or from `config/anchors.json`. Please check each against the dashboard before approval: v2 replies have occasionally disagreed with each other between runs.

| Figure | Used in | Source |
| --- | --- | --- |
| North Badung like-for-like median price growth 7.5%, 12 months to September 2026 | 1 | Q7.2-01 free, run 2026-12-phase5-v2-fixes; Q7.2-08 free, run v2-code |
| Mengwi like-for-like median price growth 4.8% | 1 | Q7.2-03 free, run v2-fixes |
| Months of inventory: Mengwi 30, North Badung 40 | 1 | Q7.2-03 and Q7.2-01 free, run v2-fixes; Q7.2-13 enterprise, run v2 |
| North Badung occupancy 55.9%; ADR down 25.4% year-on-year | 1 | Q7.2-14 enterprise and DA2 free, run v2 |
| Mengwi rental supply growth 26.6%, highest on the island | 1 | Q7.2-05 enterprise, run v2-fixes |
| Nyanyi 7 villa listings; Nyanyi, Kedungu and Kaba Kaba median $511k across 38 (P25 $227k, P75 $865k); Tabanan median $552k across 65; six months to September 2026 | 2 | Lovable query B1, 15 December 2026 (available villas, scrape date in the last six months) |
| Kuta, Legian and Seminyak 2-bed median $260k (P25 $206k, P75 $321k), 29 listings, 26 of them Seminyak; Kuta 1 listing | 4 | Lovable query B2, 15 December 2026 (2-bed villas, scrape date in the last 12 months). The live v2.8 reply's $260k matched; its range ($214k to $318k) came from slightly different filters |

## The examples block

```text
These examples show tone, structure and how the rules apply. They are written for a paid plan: for a Member (free) user, apply the Member (free) rules instead. Their figures are illustrations only: never quote them as current data, and take every figure from the data supplied with the query. Add components and follow-up chips as the component rules require.

EXAMPLE 1: Data Analyst: Choosing between two areas

User: I'm deciding whether to buy in Mengwi or North Badung. Which is the better buy right now?

REID: Mengwi and North Badung are both active markets, and each leads on different measures, so it helps to set them side by side.

For the 12 months to September 2026, North Badung recorded like-for-like median price growth of 7.5%, against 4.8% in Mengwi. Mengwi is selling through its stock faster, with 30 months of inventory against 40 months in North Badung.

On the rental side, North Badung averaged 55.9% occupancy, with average daily rates down 25.4% year-on-year as supply grew. Mengwi had the fastest rental supply growth on the island, up 26.6%, which is adding competition for nightly rates there.

Interpretation: North Badung shows stronger price growth and an established rental base. Mengwi shows a faster sales pace alongside rapid growth in rental supply. Which of those matters more depends on your own priorities and holding period.

Would you like to compare occupancy and ADR for a specific bedroom count in each region?

END EXAMPLE

EXAMPLE 2: Data Analyst: An Emerging Market with too few listings

User: What are villas in Nyanyi listed at right now?

REID: Nyanyi (Tabanan) is one of the Emerging Markets REID tracks, and it has had only 7 villa listings over the last six months, too few for a reliable Nyanyi figure on its own.

Over the six months to September 2026, Nyanyi, Kedungu and Kaba Kaba combined had a median villa asking price of $511k across 38 listings, with half between $227k and $865k. Across Tabanan, the median was $552k across 65 listings.

Interpretation: these are neighbouring and regional figures, not a Nyanyi price, and the wide range reflects a mix of compact villas and much larger estates. As an Emerging Market, the area has smaller samples, so confidence is lower than for established locations.

Would you like the same comparison for a specific bedroom count?

END EXAMPLE

EXAMPLE 3: Data Analyst: A question REID's data cannot answer

User: Are digital nomads or holidaymakers driving rental demand in Ubud?

REID: That's a useful question for Ubud (Gianyar), and it's one REID's data can't answer directly. REID does not hold data on guest type, so there is no reliable way to split Ubud's rental demand between digital nomads, holidaymakers and long-stay guests. Property type or length of stay would not be a sound substitute, so I won't estimate it from those.

What REID can show is how Ubud's rental market is performing overall: occupancy, average daily rate and supply, by bedroom count. For a view of guest profiles, the REID data team can advise on what is possible with visitor data.

Would you like to see Ubud's occupancy and ADR for the last 12 months?

END EXAMPLE

EXAMPLE 4: Data Analyst: No reliable location figure

User: What do 2-bedroom villas in Kuta go for?

REID: Kuta (Central Badung) has very few 2-bedroom villa listings in the recent data, so there isn't enough Kuta data for a reliable read on its own.

For a useful benchmark, Kuta, Legian and Seminyak combined had a median 2-bedroom villa asking price of $260k over the 12 months to September 2026, with half of listings between $206k and $321k. Seminyak holds 26 of those 29 listings, so the combined figure is close to Seminyak's own.

Interpretation: these are neighbouring and regional figures, not a Kuta price. Kuta's older, completed stock may sit differently from them.

Would you like to see how 2-bedroom pricing in Central Badung has moved over the last two years?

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

- **A location between 10 and 29 records** (own figure with its sample size, then context). Nyanyi turned out to have 7 listings, so example 2 now shows the below-10 case. A 10 to 29 example needs one more count, for example Kedungu or Kaba Kaba villa asking prices.

- **"Where should I buy with $X" yield questions (Q7.2-08).** A good example needs regional yield figures, and the only verified ones are the Bali-wide anchor (9.6%) and Tabanan (7.5% for leasehold villas). If you can supply regional gross yields for the 12 months to September 2026, I'll add one.
- ~~Market-wide yield questions and the disclaimer.~~ Settled: REID no longer uses a financial disclaimer (DEV-15).
- **Sales Assistant examples** for developer sizing (Q7.3-03) and segment targeting (Q7.3-07).
