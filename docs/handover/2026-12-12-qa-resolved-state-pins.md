# QA: resolved state-machine pin cleanup

**Scope:** remove only TODO pins whose behavior is now decided and covered by merged implementation/tests.

## Changes

- Added explicit deal-machine assertions for both disputed exits from R9/R26, implemented by merged PR #150.
- Added explicit assertion that logging a post is allowed while a draft link is required (G-DELIV-2, PRD data-model behavior).
- Removed the stale repeat-accept DB TODO; the real-Postgres test in `src/server/applications/repository.db.test.ts` verifies a second accept returns the same deal without adding a row (merged #85).
- Removed the conditional settlement-engine-missing TODO; the engine exists and the specification ran in this checkout.

## Validation

## Validation (observed)

- `pnpm exec vitest run tests/state-machine/state-machine-spec.test.ts`: 722 passed, 27 todo, 0 failed.
- `pnpm lint`: exited 0.
- `pnpm typecheck`: exited 0.
- `pnpm test`: 188 files passed, 1 skipped; 8,453 passed, 6 expected-fail, 114 todo, 0 failed.
- `DATABASE_URL=postgres://postgres:localqa@127.0.0.1:54329/postgres pnpm test`: 216 files passed, 1 skipped; 8,811 passed, 8 expected-fail, 114 todo, 0 failed. This run used local PostgreSQL 16; the test harness created and dropped its databases. PostgreSQL client concurrency deprecation warnings appeared.
- `git diff --check`: exited 0.

No application code or dependencies are changed. Highest verified level: locally verified; CI is pending for this PR head.
