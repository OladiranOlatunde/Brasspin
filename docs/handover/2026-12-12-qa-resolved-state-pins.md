# QA: resolved state-machine pin cleanup

**Scope:** remove only TODO pins whose behavior is now decided and covered by merged implementation/tests.

## Changes

- Added explicit deal-machine assertions for both disputed exits from R9/R26, implemented by merged PR #150.
- Added explicit assertion that logging a post is allowed while a draft link is required (G-DELIV-2, PRD data-model behavior).
- Removed the stale repeat-accept DB TODO; the real-Postgres test in `src/server/applications/repository.db.test.ts` verifies a second accept returns the same deal without adding a row (merged #85).
- Removed the conditional settlement-engine-missing TODO; the engine exists and the specification ran in this checkout.
- Removed the stale UX-A11Y-01 expected-failure pin from the structural and browser accessibility suites. The not-found component owns its `<main>` at the global Next boundary, so the fixture now renders it without the public route layout. The real Chromium accessibility audit and 390 px touch/overflow checks both pass.

## Validation

## Validation (observed)

- `COREPACK_HOME=/tmp/brasspin-corepack corepack pnpm@10.34.9 exec vitest run tests/state-machine/state-machine-spec.test.ts`: 722 passed, 27 todo, 0 failed.
- `COREPACK_HOME=/tmp/brasspin-corepack corepack pnpm@10.34.9 lint`: exited 0.
- `COREPACK_HOME=/tmp/brasspin-corepack corepack pnpm@10.34.9 typecheck`: exited 0.
- `COREPACK_HOME=/tmp/brasspin-corepack corepack pnpm@10.34.9 test`: 188 files passed, 1 skipped; 8,454 passed, 5 expected-fail, 114 todo, 0 failed.
- `DATABASE_URL=postgres://postgres:localqa@127.0.0.1:54329/postgres COREPACK_HOME=/tmp/brasspin-corepack corepack pnpm@10.34.9 test`: 216 files passed, 1 skipped; 8,812 passed, 7 expected-fail, 114 todo, 0 failed. This run used a fresh local PostgreSQL 16 container; the test harness created and dropped its databases. PostgreSQL client concurrency deprecation warnings appeared.
- `COREPACK_HOME=/tmp/brasspin-corepack corepack pnpm@10.34.9 exec playwright test --config=/tmp/brasspin-playwright-local.mjs e2e/a11y.spec.ts --project=mobile-390 --grep 'offer not found'`: 2 passed using system Chromium (`/usr/bin/chromium`). The stock Playwright browser download was blocked by the CDN (HTTP 403), so the full browser suite is not claimed.
- `git diff --check`: exited 0.

No application code or dependencies are changed. Highest verified level: locally verified; CI is pending for the updated PR head.
