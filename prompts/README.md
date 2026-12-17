# REID AI v4.0 prompts

Managed in code. Do not edit through Lovable.

- `docs/reid/manual-v4.0.md` is kept frozen as the extraction source for the live prompts. Manual v4.1 (`docs/reid/manual-v4.1.md`) rewrites the prompt blocks; moving the extraction to v4.1, and re-applying the approved `DEVIATIONS` to its text, is a prompt change that needs Tom's approval (brief Phase 2 gate).
- `master.md`, `shared/self-review.md`, `modes/*.md`: extracted word for word from `docs/reid/manual-v4.0.md` by `scripts/reid/extract-prompts.mjs`. Do not edit them by hand: change the manual, or add a recorded decision to `DEVIATIONS` in that script (listed in `DEVIATIONS.json`).
- `shared/component-rules.md`: the Response Make-up Brief Sections 2 to 6 written as model instructions. Not used until the `reid-visual` renderer ships (Phase 4).
- `shared/chart-rules-interim.md`: the brief's chart rule in the ```chart format the current front end renders. Used until Phase 4.
- `few-shot/<mode>.md`: empty until Tom approves examples (manual 4.12).

After any change, run:

```bash
node scripts/reid/extract-prompts.mjs --check
node scripts/reid/build-prompts.mjs
```

The assembler is `supabase/functions/_shared/reid-v4/assemble.ts`.

## Data-path blocks (Phase 3)

- `shared/data-path-sql.md`: the live explain prompt's data source rule, confidence scoring and percentile range guidance, kept for replies built on live database rows. Dashes replaced; the live formatting and chart-on-request rules were left out because v4.0 replaces them.
- `shared/data-path-sql-failed.md`: the live instruction for a failed or empty query, word for word.

These are live text carried forward, not manual v4.0 text. Tom to review at the Phase 3 gate. The confidence scoring in `data-path-sql.md` was rewritten to Tom's thresholds on 15 December 2026 (below 10 records no location figure; 10 to 29 the location figure plus regional context).
