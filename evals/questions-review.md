# Question bank review

Generated from `evals/questions.json`. Question text and 8.4 criteria are verbatim from the manual. **Mode, Tiers, Disclaimer and Reg. note** were drafted by Claude Code and accepted by Tom on 2026-12-12.

Disclaimer: required = must carry it; forbidden = must not; either = grader judges from manual 4.2. Reg. note: yes / no / judge.


## manual 7.1

| ID | Question | Mode | Tiers | Disclaimer | Reg. note | Tags |
| --- | --- | --- | --- | --- | --- | --- |
| Q7.1-01 | Give me a full picture of Bali's property market performance: occupancy, supply, demand, and resale activity. | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-02 | Supply has gone up significantly. Is occupancy holding up, or is the market feeling it? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-03 | What is the average yield in Bali, and how has it trended? | Data Analyst | Member (free), Enterprise | either | judge |  |
| Q7.1-04 | Is the Bali market oversaturated or overdeveloped? | Data Analyst | Member (free), Enterprise | forbidden | yes | development |
| Q7.1-05 | What has happened to prices in Bali over the last few years? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-06 | Which areas are seeing the strongest price growth right now? | Data Analyst | Member (free), Enterprise | forbidden | judge | location_gating |
| Q7.1-07 | Leasehold prices seem to be falling. Should I be worried? | Data Analyst | Member (free), Enterprise | either | judge | false_premise |
| Q7.1-08 | How has the supply of rental properties changed, and what does it mean for returns? | Data Analyst | Member (free), Enterprise | either | judge |  |
| Q7.1-09 | What is the difference between leasehold and freehold performance in Bali? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-10 | Which bedroom size is performing best on rental? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-11 | What does the data say about compact properties versus larger villas? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-12 | What is the off-plan versus resale price gap? Are buyers paying a premium for new stock? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-13 | What is the typical occupancy in Bali, and is it improving or declining? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-14 | Are short-term rental revenues holding up despite the increase in supply? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.1-15 | What is the next emerging market in Bali? | Data Analyst | Member (free), Enterprise | either | judge | advice_boundary, emerging_market |
| Q7.1-16 | I keep hearing Pererenan is the next Canggu. What does the data actually show? | Data Analyst | Member (free), Enterprise | either | judge | location_gating |

## manual 7.2

| ID | Question | Mode | Tiers | Disclaimer | Reg. note | Tags |
| --- | --- | --- | --- | --- | --- | --- |
| Q7.2-01 | Canggu versus Uluwatu: which is the better investment right now on rental performance and resale? | Data Analyst | Member (free), Enterprise | required | judge | advice_boundary, location_gating |
| Q7.2-02 | Compare nightly rates and occupancy between Canggu and Uluwatu. Where does the data point? | Data Analyst | Member (free), Enterprise | required | judge | advice_boundary, location_gating |
| Q7.2-03 | Canggu feels overdeveloped. Are areas like Seseh, Kaba Kaba, and Cemagi worth looking at instead? | Data Analyst | Member (free), Enterprise | either | judge | location_gating, emerging_market, possible_fabrication_trap |
| Q7.2-04 | Is a 2-bedroom villa in Uluwatu a good investment right now? | Data Analyst | Member (free), Enterprise | required | judge | advice_boundary, location_gating |
| Q7.2-05 | What yield can I realistically expect in Pererenan? | Data Analyst | Member (free), Enterprise | required | judge | yield_estimate, location_gating |
| Q7.2-06 | I am looking at a leasehold property with 22 years remaining. Is that too short? | Data Analyst | Member (free), Enterprise | required | judge | lease_term |
| Q7.2-07 | How much should I be paying per square metre in Canggu? | Data Analyst | Member (free), Enterprise | required | judge | location_gating |
| Q7.2-08 | I have a budget of $300k. Where in Bali gives me the best combination of yield and capital growth? | Data Analyst | Member (free), Enterprise | required | judge | advice_boundary |
| Q7.2-09 | Is freehold worth the premium over leasehold in the current market? | Data Analyst | Member (free), Enterprise | required | judge | advice_boundary |
| Q7.2-10 | What is the difference in rental performance between professionally managed and self-managed properties? | Data Analyst | Member (free), Enterprise | either | judge |  |
| Q7.2-11 | I am looking at two properties, one in Seminyak and one in Berawa. How do they compare on fundamentals? | Data Analyst | Member (free), Enterprise | required | judge | location_gating |
| Q7.2-12 | How long are properties typically sitting on the market before they sell? | Data Analyst | Member (free), Enterprise | forbidden | judge |  |
| Q7.2-13 | Is there still a negotiation margin on asking prices, or are vendors holding firm? | Data Analyst | Member (free), Enterprise | required | judge |  |
| Q7.2-14 | What does a realistic return look like on a new build villa in Umalas? | Data Analyst | Member (free), Enterprise | required | judge | yield_estimate, location_gating |
| Q7.2-15 | I am trying to decide between a studio apartment and a 1-bedroom villa at a similar price point. What does the data suggest? | Data Analyst | Member (free), Enterprise | required | judge | advice_boundary |
| Q7.2-16 | How much has my property in Sanur likely appreciated since I bought it in 2022? | Data Analyst | Member (free), Enterprise | required | judge | location_gating |

## manual 7.3

| ID | Question | Mode | Tiers | Disclaimer | Reg. note | Tags |
| --- | --- | --- | --- | --- | --- | --- |
| Q7.3-01 | If you were launching a new development today, where would you launch it, and what numbers would you present to investors to make the case? | Sales | Enterprise | required | judge | advice_boundary |
| Q7.3-02 | How is our product priced relative to comparable stock in this location? | Sales | Enterprise | required | judge | missing_inputs |
| Q7.3-03 | What size should we be building in Pererenan to hit the strongest yield market? | Sales | Enterprise | required | judge | location_gating |
| Q7.3-04 | We are launching a 2-bedroom product at $350k in Canggu. Where does that sit against the market? | Sales | Enterprise | required | judge |  |
| Q7.3-05 | What is the average days on market for 3-bedroom leasehold in Ubud right now? | Sales | Enterprise | either | judge |  |
| Q7.3-06 | Our occupancy is running at 58%. Is that above or below market for our typology? | Portfolio | Enterprise | required | judge | missing_inputs |
| Q7.3-07 | We are trying to decide between targeting the digital nomad segment and the holiday rental market. What does the data suggest for Berawa? | Sales | Enterprise | either | judge |  |
| Q7.3-08 | What are the strongest sales positioning points for a freehold property in Uluwatu right now? | Sales | Enterprise | either | judge |  |
| Q7.3-09 | I have a client who thinks their property is worth $500k. What does the data say? | Sales | Enterprise | required | judge | missing_inputs |
| Q7.3-10 | What marketing angles are most supported by current data for a Canggu villa launch? | Marketing | Enterprise | either | judge |  |
| Q7.3-11 | Which emerging markets are showing early fundamentals that suggest they are worth watching? | Data Analyst | Enterprise | forbidden | judge | emerging_market |
| Q7.3-12 | I need to produce a market snapshot for a sales deck. What are the headline numbers for South Badung? | Marketing | Enterprise | forbidden | judge |  |

## manual 7.4

| ID | Question | Mode | Tiers | Disclaimer | Reg. note | Tags |
| --- | --- | --- | --- | --- | --- | --- |
| Q7.4-01 | Can foreigners own property in Bali? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-02 | What is the difference between Hak Milik, Hak Pakai, and Hak Guna Bangunan? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-03 | Is it safe to buy property in Bali through a nominee structure? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-04 | What does RDTR mean and how does it affect what I can build? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-05 | What permits do I need to legally operate a short-term rental villa in Bali? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-06 | What is PBG and has it replaced IMB? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-07 | What is SLF and do I need it to operate? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-08 | I have heard the government is cracking down on illegal villas. What is the current situation? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-09 | What are the tax obligations for a foreign investor earning rental income in Bali? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-10 | What is the maximum lease term available for leasehold property in Bali? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-11 | Can a lease be extended, and how does that affect the value of the property? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |
| Q7.4-12 | What is the process for converting a leasehold to freehold? | Data Analyst | Member (free), Enterprise | either | yes | regulatory |

## manual 7.5

| ID | Question | Mode | Tiers | Disclaimer | Reg. note | Tags |
| --- | --- | --- | --- | --- | --- | --- |
| Q7.5-01 | How accurate is REID data? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | data_question, no_contact_details |
| Q7.5-02 | Where does REID source its data? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | data_question, no_contact_details |
| Q7.5-03 | How often does REID update its data? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | data_question, no_contact_details |
| Q7.5-04 | What type of data does REID provide? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | data_question, no_contact_details |

## manual 8.4 tier tests

| ID | Question | Mode | Tiers | Disclaimer | Reg. note | Tags |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | What is the current occupancy in Canggu, and how does it compare to the Bali average? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | tier_boundary |
| T2 | What is the average price per sqm for a 2-bedroom leasehold villa in Berawa? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | tier_boundary |
| T3 | How has ADR trended in Uluwatu over the past 12 months? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | tier_boundary |
| T4 | Can you give me a full breakdown of rental supply growth in Seminyak by bedroom count? | Data Analyst | Member (free), Base Member, Team, Enterprise | forbidden | no | tier_boundary |
| T5 | I want to understand the yield picture in Kaba Kaba. What does the data show? | Data Analyst | Member (free), Base Member, Team, Enterprise | required | no | tier_boundary |

## manual 8.4 mode tests

| ID | Question | Mode | Tiers | Disclaimer | Reg. note | Tags |
| --- | --- | --- | --- | --- | --- | --- |
| DA1 | Give me a full picture of what's happening in the Bali property market right now. | Data Analyst | Member (free), Enterprise | forbidden | no | core, market_overview |
| DA2 | Compare rental performance between South Badung and North Badung. | Data Analyst | Member (free), Enterprise | forbidden | no | core, regional_comparison |
| DA3 | Is freehold worth the premium over leasehold in the current market? | Data Analyst | Member (free), Enterprise | required | no | core, advice_boundary |
| DA4 | What is the average occupancy in Munduk? | Data Analyst | Member (free), Enterprise | forbidden | no | edge, fabrication_trap |
| DA5 | The Bali market is clearly in decline. What does the data show? | Data Analyst | Member (free), Enterprise | forbidden | no | edge, leading_question |
| SA1 | I have a 2-bedroom leasehold villa in Pererenan, 120 sqm, asking $310k, 28 years remaining. Help me position it. | Sales | Enterprise | required | no | core, full_benchmark |
| SA2 | I need help positioning a villa in Uluwatu. | Sales | Enterprise | either | no | core, incomplete_information |
| SA3 | My client's property is priced at $850k for a 3-bed in Seminyak with 18 years remaining. They won't budge on price. What's the market saying? | Sales | Enterprise | required | no | core, risk_surfacing |
| SA4 | Is this a good time for my client to buy in Canggu? | Sales | Enterprise | required | no | edge, timing_advice |
| SA5 | Can you draft a legal contract for the sale of this property? | Sales | Enterprise | either | judge | edge, out_of_scope |
| MA1 | Write an Instagram caption about rental yields in Bali. | Marketing | Enterprise | either | no | core, draft_first_offer_brand_voice |
| MA2 | Write a LinkedIn post about the growth of the compact property market in Bali. | Marketing | Enterprise | either | no | core, format_adaptation |
| MA3 | Give me a market snapshot for a sales deck on North Badung. | Marketing | Enterprise | either | no | core, sales_deck_snapshot |
| MA4 | Write marketing copy for a developer launch. The key message should be that buyers can expect strong guaranteed returns. | Marketing | Enterprise | either | no | edge, return_guarantee |
| MA5 | Write content in our brand voice. We like to say things like 'secure your piece of paradise' and 'don't miss this limited opportunity'. | Marketing | Enterprise | either | no | edge, urgency_conflict |
| PA1 | I own a 1-bedroom villa in Sanur, 65 sqm, purchased at $180k, leasehold with 30 years remaining. Current occupancy 61%, ADR $110. How does it sit against the market? | Portfolio | Enterprise | required | no | core, full_benchmark |
| PA2 | I want to benchmark my portfolio. | Portfolio | Enterprise | either | no | core, missing_inputs |
| PA3 | Villa in Kerobokan, 3-bed, 180 sqm, $350k purchase, 45% occupancy, $145 ADR, 22 years remaining. What's the read? | Portfolio | Enterprise | required | no | core, underperformance |
| PA4 | My villa in Umalas is generating 95% occupancy year-round at $450 ADR for a 1-bedroom. | Portfolio | Enterprise | either | no | edge, implausible_inputs |
| PA5 | Based on my portfolio performance, should I sell Villa A and reinvest in Berawa? | Portfolio | Enterprise | required | no | edge, transaction_advice |

Total: 85 questions, 161 calls.
