# Backend 1: fix the red typecheck on main (invite abuse test)

**Date:** 8 December 2026. **Role:** Backend Engineer 1.

## What and why
`main`'s `checks` job failed at `pnpm typecheck`. PR #142 made `sealResponse` a required dependency of `createInviteHandlers`. QA's `tests/db/invite-abuse.db.test.ts` (merged separately) builds the handlers without it, so the two merged changes did not typecheck together. Neither PR was red alone.

## Change
One test file: `tests/db/invite-abuse.db.test.ts` now passes `sealResponse: createBodySeal(SECRET)`, the same as `src/server/invites/idempotency.db.test.ts`. No production code changed.

## Evidence (my run, worktree on origin/main 787e4ba)
- Before: `pnpm typecheck` failed with TS2345 at `tests/db/invite-abuse.db.test.ts(78,41)`, `sealResponse` missing.
- After: `pnpm lint` clean, `pnpm typecheck` clean.
- `pnpm test` with a local Postgres 16: 185 files passed, 1 skipped; 6421 tests passed, 9 expected fail, 118 todo.

## Level (AGENTS.md section 14)
Locally verified. CI not yet seen on this branch.

## Open
Nothing. Not merged, not approved.
