# Backend 1: statement run (T8, T9), 7 December 2026

Slice 5 of `docs/agents/tasks/2026-12-07-wave2/backend-1.md`. PRD §10.5.3, §10.7.2, §10.7.4 (rules 3 and 6). Founder rulings 1 to 3 and 11 apply (none changes this slice).

## What changed

The tick now runs the statement run in two steps, `statement_run` (T8) and `statement_review_deadline` (T9):

- `measuring` deals past `settle_after` plus the C-52 grace of 48 hours: no approved deliverable gives `lapsed` (no statement); creator-reported items that would change the result give `awaiting_founder_review` with a 3-day `review_deadline`; otherwise `statement_issued`.
- `awaiting_founder_review` deals past `review_deadline`: `statement_issued` with decision accept = false.
- INV-13: the stored terms must hash to `terms_hash` (under the stored `canon_version`) before any statement. A mismatch, unparseable terms or metrics the engine refuses write no statement and raise one open integrity flag.
- The money comes only from `computeSettlement` (`src/server/domain/settlement`); there is no second implementation.
- Writes are one SQL statement each, guarded by the deal's current status: the move, `settlements` version 1 (integer cents), audit rows (`deal.transition`, `settlement.issue`) and outbox notices (E-14 to the founder, E-15 to both) exist together or not at all. A repeat or an overlapping tick finds nothing to do.

No migration: every column needed already exists (`settle_after`, `review_deadline`, `founder_decision_accept_reported`, `settlements`, `integrity_flags`, `notifications_outbox`). `bp_app` already has insert on `settlements` and `audit_log`.

## Files

- `src/server/domain/settlement/statement-run.ts` (pure planner) and `statement-run.test.ts` (property tests, written first)
- `src/server/statements/` : `repository.ts`, `repository.drizzle.ts`, `run.ts`, `run.test.ts`, `fake-repository.test-utils.ts`, `repository.db.test.ts`
- `src/server/tick/service.ts`, `runtime.ts` (two steps, optional `statements` dependency), `service.test.ts`, `repository.db.test.ts` (step list now 12)
- `src/config/constants.ts` (`LATE_EVENT_GRACE_HOURS`, `STATEMENT_REVIEW_DAYS`)
- `docs/architecture/open-questions.md` (OQ-S1 to OQ-S9)

## Open issues and risks

- **OQ-S1 (important):** nothing yet moves a deal from `active` to `measuring` or sets `settle_after`, so this run has no input in production until that step exists. Not part of slice 5.
- **OQ-S4:** customer and revenue ladders settle at 0 until a verified source exists.
- The email sender must map templates `E-14` and `E-15` (payload ids only).
- Founder-decision endpoint (`founder_decides`) and revisions (v2) are other slices; the run only writes version 1.

## Next steps

Slice 6 (mark paid) reads the `statement_issued` deals and the version 1 settlement written here. A step for `active -> measuring` with `settle_after` is needed (OQ-S1).
