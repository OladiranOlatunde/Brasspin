# 8 December 2026: Architect: main red at 3e8ea47 (typecheck and DB job)

**Cause (read, not guessed):** #142 made `sealResponse` a required dependency of `createInviteHandlers`. QA's #128 (`tests/db/invite-abuse.db.test.ts`) merged after it and still built the handlers without it. `pnpm typecheck` on `main` at 3e8ea47 gave `TS2345 ... Property 'sealResponse' is missing`. GitHub showed `checks` and `db` failed on that commit; `secret-scan` passed. (An earlier red on `dcab6a7` was a billing block and is separate.)
**Fix:** the test now passes `sealResponse: createBodySeal(SECRET)` (two lines, same pattern as `src/server/invites/idempotency.db.test.ts`). No source change.
**Ran:** `pnpm typecheck` 0 errors; `pnpm vitest run tests/db/invite-abuse.db.test.ts` with local Postgres: 31 passed, 1 expected fail. Full suite and lint: see the PR.

**Second failure on the same commit:** `tests/invariants/copy-gate-coverage.test.ts` pinned the old invite line ("...your best deliverable only.") as a known defect. #151 reworded the line, so the pin started passing and the expected-fail entry failed the suite. The pin entry is removed (as its own comment says to do when the wording changes); the gate is unchanged.
