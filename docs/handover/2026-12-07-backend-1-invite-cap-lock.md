# Backend 1: invite pending-cap race (per-offer advisory lock)

Task: wave 2, Backend 1, item 2 (QA finding). Based on `origin/main` at 907a134 (#139 merged, real transactions).

## What changed
- `createDrizzleInviteRepository.createInvite` now runs in one `db.transaction`. The first statement is `pg_advisory_xact_lock(hashtextextended(<offer id>::text, 0))`, held to commit. The existing cap-checked insert (count of pending invites below the cap, then invite, outbox row and audit row in one statement) runs under it. Concurrent creates for one offer queue behind each other, so each sees the invites the previous one committed. Different offers hash to different keys and do not wait on each other.
- Removed the after-the-fact ranking by app-clock `created_at` that withdrew invites past the cap (`pending_cap_race`). Under the lock it can never fire, and a refused create now writes nothing (no revoked leftover, no suppressed outbox row, no audit row).
- No schema change, no new dependency, no service signature change (`service.ts` is untouched: it already maps `cap_reached` to the existing `state_conflict` message).
- The old "concurrent creates" test shared four connections between 14 calls. With transactions that would interleave on one connection, so it is replaced by tests that use one connection per call.

## Tests (`src/server/invites/service.db.test.ts`, describe "pending cap under concurrency")
1. 9 seeded, 12 parallel creates on one offer: exactly 1 ok, 11 get the cap `state_conflict`, and the offer has exactly 10 invite rows, 10 pending, 10 queued outbox rows.
2. Two offers, 24 parallel creates alternating offers: each offer reaches exactly the cap (10), independently.
3. A transaction holding the lock for offer A does not block a create on offer B (3 s guard).

## Evidence
- Before the fix (test written first): 3 of 3 runs failed on test 1; first run showed `invites: 16, pending: 10, queued: 10` (6 withdrawn leftovers) against the expected 10 rows.
- After the fix: whole file 18 of 18 tests pass, 20 of 20 consecutive runs.
- `pnpm lint` clean; `pnpm typecheck` clean.
- `pnpm test` without DATABASE_URL: 150 files passed, 1 skipped; 5853 tests passed, 8 expected fail, 116 todo.
- `pnpm test` with DATABASE_URL (Postgres 16, own database): 165 files passed, 1 skipped; 6035 tests passed, 9 expected fail, 116 todo.

## Open issues and risks
- Flaky test on main, not caused by this change: `src/server/invites/token.test.ts` "does not open under another secret, after an edit, or when blanked". It failed 1 of 6 runs on this branch and 1 of 8 runs on unmodified main. The "edit" replaces the last two characters of the sealed part with `AA`, which can equal the original characters. Needs a deterministic edit (flip a character). Left alone as out of scope.
- The lock is per transaction and per offer; `resend`, `accept` and `revoke` are single statements and not affected.
- Concurrent accepts at a pass limit (noted by QA) are not touched here.

## Decisions needed
None.

## Next steps
CI (`checks`, `db`, `secret-scan`) to run on the PR; a human reviews and merges.
