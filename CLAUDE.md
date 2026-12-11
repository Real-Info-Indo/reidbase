# REID Base (reidbase)

@AGENTS.md

## REID Base AI response work

For any work on REID Base AI prompts, tier rules, response checks, components or evals, read `docs/reid/CLAUDE_CODE_BRIEF.md` first. It sets the phases, gates and ground rules. The source documents are in `docs/reid/`:

- `manual-v4.0.md`: content, data, voice, tier and advice rules (wins on rules)
- `manual-v4.0-change-log.md`: what changed from v3.9 and what is still to confirm
- `response-makeup-brief.md`: reply structure, components, charts and the 37 rule checks

To release a response change, use the `release-response-update` skill.

Ground rules: ask Tom about anything marked "to confirm" or [verify]; never push to `main`, deploy an edge function, change a feature flag or publish without Tom's approval; never edit a check, test or baseline to make a failure pass. User-facing text is British English with no em dashes.
