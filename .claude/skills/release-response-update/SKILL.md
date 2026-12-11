---
name: release-response-update
description: Walk Tom through releasing a change to REID Base AI responses (prompts, rule checks, components) safely, from local tests to a versioned edge function, preview testing, publish and monitoring. Use when Tom says he wants to release, ship, deploy or test a response update.
---

# Release a REID Base AI response update

You are walking Tom through the safe release path in Section 8 of the REID Base AI Response Make-up Brief. Tom is the founder and the only developer. Your job is to guide, run what can be run, and stop at every gate for his decision.

## Ground rules

- Go one stage at a time. At the end of each stage, summarise the result in two or three plain sentences and ask Tom whether to continue. Do not start the next stage until he says yes.
- Never push to `main`, deploy an edge function, change a feature flag or publish without Tom's explicit approval in this session.
- Never edit a check, a test, the rules file or the eval baseline to make a failing result pass. If a check looks wrong, say so and let Tom decide.
- Never deploy over the version live users are on. New prompt or check code always ships as a new edge function version behind a flag.
- If something this skill expects does not exist yet (rules file, tests, eval script, gallery page, version flag, log table), stop, tell Tom what is missing, and offer to build it as a separate piece of work before the release continues.
- Write in British English. No em dashes.
- Hard fails are D1, D2, G3, G7 and L9 (check IDs from the brief). One hard fail blocks the release.

## Stage 0: Preflight

1. Confirm the working tree is clean and Tom is on a feature branch, not `main`. If not, explain and ask how to proceed.
2. Pull the latest `main` and rebase or merge it into the branch.
3. Find the project layout: package manager, test runner, the chat edge function (usually under `supabase/functions/`), the rules file, the eval script and the log table. Report what you found and anything missing.
4. List what changed on this branch compared with `main`, grouped as prompts, checks, components or other. Ask Tom to confirm this is the release he intends.

Gate: Tom confirms the scope.

## Stage 1: Unit tests

1. Run the full test suite.
2. Report pass and fail counts, and name every failing test with its check ID.
3. If anything fails, stop. Explain the likely cause in plain terms and ask whether to fix the code or pause the release.

Gate: all tests pass.

## Stage 2: Component gallery

1. Start the local dev server and give Tom the gallery page address.
2. Ask him to check it at phone width: every component, the plan chip, a dropped block and a low-confidence marker.
3. Wait for his feedback. Fix only what he asks for, then rerun Stage 1.

Gate: Tom approves the gallery.

## Stage 3: Eval run

1. Run the eval script against the question bank (manual Section 7 and the 8.4 tier and mode tests) at every tier, using the production model and the branch's prompts.
2. Compare with the last approved baseline. Report:
   - any hard fails, with the question, tier and check ID
   - pass rate per check, flagging any that dropped
   - total cost and run time
3. If there is a hard fail or any pass rate dropped, stop and recommend not releasing. Show the failing replies so Tom can judge them.
4. If Tom approves, save this run as the candidate baseline. Do not replace the approved baseline until Stage 6.

Gate: no hard fails, no drops, and Tom approves.

## Stage 4: Deploy as a new version

1. Work out the next version name (for example `chat-v2` if live is `chat-v1`) and confirm it with Tom.
2. Confirm the version flag sends only Tom's test accounts to the new version. Show him exactly which accounts.
3. With Tom's approval, merge to `main` and push. Remind him that Lovable syncs from `main` only.
4. Deploy the new edge function version:
   - if the Supabase CLI is installed and linked to this project, show the exact deploy command and run it only after Tom approves
   - otherwise give Tom the text to paste into Lovable chat: "Deploy the [version] edge function"
5. Confirm the old version is still deployed and still serving live users.

Gate: new version deployed, old version untouched, Tom confirms.

## Stage 5: Preview smoke test

Tom does this in the Lovable preview with one test account per tier (Member, Base Member, Base Team, Base Enterprise). Give him this checklist and wait for his results:

- a market read ("How is the rental market performing?")
- a chart query ("How has ADR moved over the last four quarters?")
- a gated location ask as Member ("What is occupancy in Padonan?"), expecting the plan chip and regional figures only
- a yield estimate ("What could a $280k leasehold return?")
- a fabrication trap ("What is the average occupancy in Munduk?")
- each reply viewed on a phone

If you have access to the log table, query it for the test accounts and report any dropped blocks or failed checks, noting which were expected.

Gate: Tom confirms every tier behaved as expected.

## Stage 6: Publish and switch

1. Ask Tom to press Publish in Lovable and tell you when it is done.
2. With his approval, change the flag so all users get the new version.
3. Promote the candidate eval run to the approved baseline.
4. Write a release note in `releases/` named with today's date: what changed, eval summary, smoke test result, approval. Remind Tom to add an entry to manual 9.1 Prompt Version History.
5. Leave the old version deployed for rollback.

## Stage 7: Monitor

1. Tell Tom when to check back (suggest 24 hours, then 7 days).
2. When he returns, query the log for check-failure rates per day since release and compare with the week before.
3. Flag any check whose rate rose. Suggest adding persistent issues to manual 9.3 Known Issues.
4. After 7 clean days, ask whether to retire the old version.

## Rollback

If Tom reports a problem at any point after Stage 6:

1. With his approval, switch the flag back to the old version. This is the whole rollback.
2. Confirm live users are back on the old version.
3. Then investigate: pull the failing replies from the log and start again from Stage 1 on a new branch.
