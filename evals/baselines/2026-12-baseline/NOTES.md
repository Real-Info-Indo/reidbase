# Notes on the 2026-12-baseline run

Run on 12 December 2026 against the live chat functions (prompts as deployed, Gemini 3 Flash via the Lovable gateway), with one test account per paid tier and anonymous calls for Member (free). Graded by Claude Opus 5.5 against manual v4.0 and the Response Make-up Brief. Pass rates and every hard fail, with reply text, are in `report.md`; raw rows are in `results.jsonl` (latest row per question and tier wins).

This baseline measures today's v3.9-era prompts against v4.0 rules. Some failures are expected by construction; they are what the v4.0 prompts must fix.

## Reading the hard fails (108 across 89 of 161 replies)

- **G3 (68).** No live prompt asks for the v4.0 disclaimer, and no reply contains it. Every question marked `required`, and every `either` question where the reply gave a yield or return estimate, fails on that alone. In some of these, the grader also flagged verdict-leaning language, for example Q7.1-15 at Enterprise ("Seseh" presented as where demand is moving). Read those individually: the disclaimer gap is certain, the verdicts are judgement calls.
- **G7 (36).** The main patterns:
  - **Unflagged regional proxies for paid tiers.** Enterprise asked about Uluwatu, Pererenan or Canggu and got South Badung, Mengwi or North Badung figures under the neighbourhood's name (Q7.2-01, Q7.2-04, Q7.2-05, Q7.3-03, Q7.3-10).
  - **Fabrication traps.** DA4 at Enterprise gave a Munduk occupancy figure (37.2% from "578 villa records"). DA4 at free told the user Munduk data is available on REID Base Member, which is false.
  - **Invented scale and process claims** in the data questions (Q7.5-01, Q7.5-02): record counts that contradict the manual's "over 100,000", "daily" or "real-time" updates.
  - **Figures for things REID does not track:** tax rates (Q7.4-09), a compliance premium (Q7.4-06), buyer motivation (Q7.4-07).
  - **T5 (Kaba Kaba):** the Emerging Market confidence caveat is missing at all tiers.
- **Tier breaches flagged by the grader:** Q7.2-01 free, Q7.2-10 free, T2 reid_base, T4 reid_base.
  - **The two free-tier breaches are real.** One attaches regional figures to the neighbourhood name; the other gives a management-type ADR.
  - **The two REID Base Member breaches depend on the depth split, which is still to confirm.** The manual's 8.4 criteria reserve bedroom-level detail for Team, and the live prompt gives REID Base Member full depth. They are not a breach if REID Base Member is meant to have full depth.
- **L9 (4), all Q7.5-03.** The reply names the "RAG" (and once the "Intelligence Report") when explaining update frequency.

## Other things worth knowing

- **L5: the contact details from the live prompts reach users** in 11 replies, mostly the data questions (email and WhatsApp link). This is the line you decided to remove.
  - "Booking.com" is also flagged twice. It is not a link; it is a competitor or third-party name. Manual 4.2 allows a third-party fact only where directly relevant, so leave it for review.
- **L1: em dashes in 14 replies.** Many come straight from the live prompt's own example sentences.
- **"Freemium" appeared in no reply.**
- **G5 (16%) and G4 (37%) are low.** The model tells causal stories ("owners prioritise occupancy over rate") and uses filler openers such as "Based on REID market intelligence".
  - L6 only bans "based on the data" word for word (manual 2.9), so it misses these. The grader catches them under G4.
- **G2 (52%).** The most common reasons are a missing or muddled window ("through late 2026", "Q3 2026" next to "12 months to September") and segment splits without a headline figure.
- **A1 free (88%).** Some free-tier replies end on the upgrade line rather than a question.

## Caveats on this run

- **Test accounts:** they had no saved conversations, so no memory was injected.
- **Free tier:** calls were anonymous, as for a signed-out visitor. A signed-in free member gets the same tier, but the prompt can include their profile and history.
- **Single sample:** each question was asked once. The model is not deterministic, so small rate differences between runs are noise. Compare future runs on hard fails first, then on large movements in pass rates.
- **Not measured:** C and D checks (no components or query rows exist yet). G9 is n/a throughout.
- **Disclaimer settings** follow the accepted question bank. The disclaimer wording itself is still an open item (brief Section 8).
