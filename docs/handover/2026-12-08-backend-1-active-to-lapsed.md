# Backend 1: active to lapsed tick step (PRD 10.5.3)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend/b1-active-to-lapsed · **Base:** origin/main (a333659), not stacked

## What changed and why

A deal whose deliverables are all `lapsed` or `cancelled` stayed `active` forever: the deal machine has the edge (`active --all deliverables lapsed/cancelled--> lapsed`, event `lapse`, actor system, guard `allDeliverablesLapsedOrCancelled`) but no tick step took it. The tick has a new step, `deal_lapse`, just before `statement_run`.

- Pure rule `planDealLapse` (`src/server/domain/settlement/deal-lapse.ts`): asks the deal machine for the move; waits for a non-active deal, a deal with no deliverables, or any deliverable that is not lapsed or cancelled. "Lapsed or cancelled" is derived from the deliverable machine (terminal, and either a lapse-event target or never reached by an event), not typed; a test pins it to `cancelled` and `lapsed`.
- One SQL statement per move: lock the deal `FOR UPDATE SKIP LOCKED`, guard on status `active`, at least one deliverable and none outside lapsed/cancelled, set the status, insert one `deal.transition` audit row (system, request id, before/after, event `lapse`).
- Optional tick dependency `lapse`, wired in `src/server/tick/runtime.ts`. No migration, no new dependency.
- Conflicts to expect with #176, #175, #158: `src/server/tick/service.ts`, `service.test.ts`, `repository.db.test.ts` (step counts; this PR makes it 13 steps, #176 adds one more). Keep every step. `open-questions.md` entries here are OQ-S14 to OQ-S16 to avoid #176's S10 to S13; OQ-S12 (in #176) should be marked resolved once both merge.

## Files

`src/server/domain/settlement/deal-lapse.ts` (+ `.test.ts`), `src/server/lapse/` (`repository.ts`, `repository.drizzle.ts`, `run.ts`, `run.test.ts`, `repository.db.test.ts`), `src/server/tick/{service,runtime}.ts`, `service.test.ts`, `repository.db.test.ts`, `docs/architecture/open-questions.md`.

## Tests

See the PR description for exact commands and counts.

## Risks and open issues

- A deal lapses on the next tick (up to 5 minutes), not inside the deliverable transition.
- The write guard is inside one statement under READ COMMITTED; deliverable terminal states have no exit in the machine, so a real race needs a status written outside the machine. The race tests simulate it by changing the row between read and write.
- No notice or reliability event is written on this move (OQ-S15).

## Decisions needed

Confirm OQ-S14 to OQ-S16, especially "no deliverables never moves".

## Next steps

Merge order with #176; then re-run the tick tests after resolving the step-count conflicts.
