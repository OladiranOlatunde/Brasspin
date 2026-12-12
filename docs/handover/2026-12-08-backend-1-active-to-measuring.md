# Backend 1: active to measuring tick step (OQ-S1)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend/b1-active-to-measuring · **Base:** main (dcab6a7)

## What changed and why

The statement run (#155) reads deals in `measuring`, but nothing moved a deal there or set `settle_after`. The tick has a new step, `start_measuring`, that runs just before `statement_run`. PRD 10.5.3 gives the trigger (`active --all deliverables terminal--> measuring`, deal event `deliverables_finished`) and PRD 10.7.4 rule 1 / EC-11 give `settle_after` (the last window end). The step reads active deals whose deliverables are all terminal, asks a pure rule for the move, and applies it in one SQL statement.

- Terminal = a deliverable status with no way out in the deliverable machine (derived, not typed): `approved`, `rejected`, `lapsed`, `cancelled`.
- `settle_after` = latest `first_posted_at + measurement_days` over approved deliverables. The 48 h grace (C-52) is added by the statement run, not stored. With nothing approved, `settle_after` = now, so the run lapses the deal.
- Deals whose deliverables are all `lapsed`/`cancelled` are left alone (PRD edge `active -> lapsed`, not built; OQ-S12). Deals with no deliverables never move.
- One statement: lock the deal row (`FOR UPDATE SKIP LOCKED`), move it only while it is still `active` and every deliverable is still terminal, set `settle_after`, insert one `deal.transition` audit row from the moved row. A repeat or an overlapping tick moves nothing twice.
- No migration: `deals.settle_after` and every other column already exist.

## Files

- `src/server/domain/settlement/measuring-start.ts` and `.test.ts` (pure rule; tests written first, incl. a property test)
- `src/server/measuring/` : `repository.ts`, `repository.drizzle.ts`, `run.ts`, `run.test.ts`, `repository.db.test.ts`
- `src/server/tick/service.ts` (new step `start_measuring`, optional `measuring` dependency), `runtime.ts` (wired), `service.test.ts`, `repository.db.test.ts` (step count now 13)
- `docs/architecture/open-questions.md` (OQ-S1 resolved; OQ-S10 to OQ-S13 defaults)

## What I ran and saw

See the PR description for exact counts. Real Postgres 16 on 5433, database `bp_measuring`.

## Open issues and risks

- OQ-S12: the `active -> lapsed` step (all deliverables lapsed/cancelled) is not built; those deals stay `active`.
- The reading "settle_after excludes the grace" follows the statement run already merged; PRD C-52 text can also be read as "settle_after includes it" (OQ-S11).
- A deal whose last deliverable becomes terminal moves on the next tick (up to 5 minutes later), not inside the deliverable transition.

## Decisions needed

Confirm OQ-S10 to OQ-S13 defaults, especially OQ-S11 and OQ-S12.

## Next steps

Build the `active -> lapsed` step (OQ-S12); then slice 6 (mark paid).
