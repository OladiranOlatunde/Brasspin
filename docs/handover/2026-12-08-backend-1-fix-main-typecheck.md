# Backend 1: fix the red typecheck on main (invite abuse test)

**Date:** 8 December 2026. **Role:** Backend Engineer 1.

## What and why
`main`'s `checks` job failed at `pnpm typecheck`. PR #142 made `sealResponse` a required dependency of `createInviteHandlers`. QA's `tests/db/invite-abuse.db.test.ts` (merged separately) builds the handlers without it, so the two merged changes did not typecheck together. Neither PR was red alone.

## Change
Two test files. First, `tests/db/invite-abuse.db.test.ts` now passes `sealResponse: createBodySeal(SECRET)`, the same as `src/server/invites/idempotency.db.test.ts`. No production code changed.

## Second change: stale pin in the copy-gate test
After #140 (QA copy gates) and #149 (Frontend rewording) both merged, `tests/invariants/copy-gate-coverage.test.ts` still listed `invites.ts invite.terms.views.best` under KNOWN defects. The copy now reads "Only your highest-viewed deliverable counts toward views.", so the expected-fail test passes and the `db` job on main fails with "Expect test to fail". The test's own message says a fixed defect is removed from the list, so I removed that one line. This is QA's file; QA should confirm.

## Evidence (my run, worktree on origin/main 3e8ea47 plus this change)
- Before: `pnpm typecheck` failed with TS2345 at `tests/db/invite-abuse.db.test.ts(78,41)`, `sealResponse` missing.
- After: `pnpm lint` clean, `pnpm typecheck` clean.
- `pnpm test` with a local Postgres 16: 186 files passed, 1 skipped; 8107 tests passed, 10 expected fail, 118 todo.
- `pnpm test` without DATABASE_URL: 163 files passed, 1 skipped; 7792 tests passed, 8 expected fail, 118 todo.

## Level (AGENTS.md section 14)
Locally verified. CI not yet seen on this branch.

## Open
Nothing. Not merged, not approved.
