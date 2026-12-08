# QA handover, 8 Dec 2026: live-check pin flipped, cap-test runs, pin status

Lane: QA. Base: `main` at 82c81e2.

## Changed
- `tests/tick/live-check-time-budget.test.ts`: the `it.fails` pin is now a plain test. Backend's fix (#148) stops the
  step through a stop signal the tick passes in, so calling `runLiveChecks` alone can never stop. The test now runs the
  real `createTickService` with a clock that advances 5 s per YouTube request and checks: the clock stays within the
  55 s tick budget, fewer than 200 posts were checked, `invite_expiry` and `pass_reconcile` still ran, no step skipped.
- Mutation check: replacing the stop condition with `return false` fails it (`expected 1000000 to be <= 55000`).

## Invite cap test, 20 runs each (`src/server/invites/service.db.test.ts`, real Postgres 16)
| Tree | Setup | Passed |
|---|---|---|
| `main` 82c81e2 | test alone, 20 runs | 20/20 |
| `main` | whole file, 20 runs | 20/20 |
| `main` | 4 copies of the file in parallel, 20 rounds | 19/20, one failure: `expected 12 to be less than or equal to 10` |
| `main` | 6 copies in parallel, 20 rounds | 19/20, one failure |
| #157 (`backend/b1-invite-cap-lock`) merged with `main` | alone, 4 and 6 copies in parallel | 20/20, 20/20, 20/20 |
The race on `main` is real and shows only under load (12 pending against a cap of 10). #157 held in all 60 runs.
Not a proof of absence. #157 is not merged; the tree tested is a local merge of its head with `main`.

## Pin status after this run
- Live-check budget: flipped (this PR).
- "best" copy: with #149 merged into #140's gate, the `KNOWN` pin for `invite.terms.views.best` goes red, as intended. Flip when #149 merges, remove the `KNOWN` entry then.
- Dark ring: #144 changes `--field-edge` dark to oklch(0.58 0.01 85) and drops the `it.fails`. With #144 merged into `main`, `tests/a11y` and `src/styles`: 195 passed, 1 expected fail (unrelated).
- Not-open invite headers: no fix on `main` or in an open PR. Still pinned in #128.

## Independent re-run, clean databases, `main`
`npx vitest run` with `DATABASE_URL` set: 168 files passed, 1 skipped (all todo), 6045 passed, 9 expected fail, 116 todo. 17 DB files, 187 DB tests, 187 passed.
All QA branches (#128, #140, #143, #145, this one) merged onto `main`: 7807 passed, 0 failed, 118 todo. `pnpm lint` and `pnpm typecheck` clean on this branch.

## Not run
Cross-tenant, ingest and journey tests for statements, mark-paid, disputes, receipts, ingest: the routes are not on `main` (#155, #156, #158, #150 and the ingest route are unmerged). Polar sandbox: no products. k6: no binary.
