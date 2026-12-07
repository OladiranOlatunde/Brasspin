# Acknowledge, dispute and the 7-day silence (PR number set on opening)

**Lane:** backend · **Date:** 2026-12-07 · **Branch:** backend/b1-acknowledge-dispute · **Base:** main

## What changed and why
Slice 7 of `docs/agents/tasks/2026-12-07-wave2/backend-1.md` (PRD 10.5.3, 10.5.5, tick T11; founder rulings 1 and 11).

- `POST /api/v1/deals/{id}/acknowledge`: the creator moves `paid_marked` to `completed` (event `acknowledge`, guard `withinAcknowledgementWindow`).
- `POST /api/v1/deals/{id}/dispute`: body `{reason: not_received|wrong_amount|other, note?}` (note at most 300 characters, trimmed, control characters removed). `paid_marked` to `disputed`.
- Tick step `acknowledgement_window` (T11): `paid_marked` for 7 days becomes `completed_unacknowledged` (event `acknowledgement_window_elapsed`), no receipt.
- Each change is one SQL statement (data-modifying CTEs): deal row, `payment_confirmations` row (`creator_acknowledged`, `creator_disputed`, `auto_unacknowledged`), audit row, and for a dispute one `dispute_raised` reliability event against the founder (US-11 "dispute count is recorded") and three `E-18` outbox rows (creator, founder, `SUPPORT_EMAIL`), ids only.
- Both routes: same-origin check, required Idempotency-Key, per-user rate limit, creator-only (other users 404, the deal's founder 403).
- No receipt is issued anywhere in this slice (slice 8). No migration. No new dependency.

## Files
- New: `src/server/acknowledgement/{repository,repository.drizzle,service,handlers,runtime}.ts`, tests `handlers.test.ts`, `tick.test.ts`, `repository.db.test.ts`; `src/server/domain/dispute-input.ts`; routes `src/app/api/v1/deals/[dealId]/{acknowledge,dispute}/route.ts`.
- Shared files, additive only: `src/config/constants.ts` (4 constants at the end, plus a BRAND import), `src/server/tick/service.ts` (one optional dep, one step appended at the end of the plan), `src/server/tick/runtime.ts` (one import pair, one line), `src/server/tick/service.test.ts` and `src/server/tick/repository.db.test.ts` (step list gains one entry), `src/server/http/mutating-routes.test.ts` (two rows), `docs/architecture/open-questions.md` (section appended).

## What I ran and saw
See the PR description for exact counts. Last runs on this branch (after the reliability event was added; with DATABASE_URL 6080 passed and 1 flake in `store.db.test.ts`, listed below; without, 5893 passed). Earlier clean run: `pnpm lint` clean, `pnpm typecheck` clean, `pnpm test` with DATABASE_URL (own database bp_ack_dispute): 163 files passed, 1 skipped; 6081 tests passed, 8 expected fail, 116 todo. Without DATABASE_URL: 150 files passed, 1 skipped; 5893 passed, 7 expected fail, 116 todo. The slice's own suites: 63 tests (handlers, tick, real Postgres), run 6 times in a row green, including the three-way race over 25 deals on separate connections.
Not run: `pnpm build` (forbidden), Playwright, axe, lhci (no UI in this slice).

## Open issues and risks
- Full runs on this branch showed two flakes in code this slice does not touch: `src/server/idempotency/store.db.test.ts` "20 simultaneous requests" (1 failure in 4 isolated runs) and `src/server/invites/service.db.test.ts` "concurrent creates cannot exceed the cap" (the known cap race, task item 2). Both passed in the final full run.
- The dispute note is stored in the audit row, not a column (see open-questions). No consumer reads it yet.
- Nothing sends `E-18` yet: rows sit `queued` until the outbox sender exists. The pre-deadline nudge (ruling 1) is not built.
- The window starts at the newest `founder_marked_paid` row. That row is written by the mark-paid PR (not merged when this was written); until then only seeded data reaches `paid_marked`.
- Revised statements (PRD 10.5.5): a re-marked-paid deal is not covered here beyond "newest marked-paid row wins".

## Decisions needed
- Add a `payment_confirmations.note` column (migration) or keep the note in the audit row?
- Should silence (`completed_unacknowledged`) email the founder and creator? None is sent now.

## Next steps
Slice 8 (receipts): issue on acknowledgement and on dispute resolution; hook into `resolve()` in `src/server/acknowledgement/repository.drizzle.ts` for the acknowledge path.
