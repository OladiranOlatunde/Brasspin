# QA handover

## QA round follow-ups

- A1: Removed SM-DEF-01's `it.fails` pin and defect annotation on the `backend/dedupe-canonical` stack; replaced the harness sanity probe with an unrelated unreachable transition. PR #84 is stacked on #73. `git diff --check` passed. Vitest, lint, typecheck and full test suite were not run because dependencies are unavailable in this environment (`pnpm` cannot create `/home/agent/.local/share/pnpm`).
- A2: Task 1 (`qa/vitest-jsx`) was resolved by merged PR #50 (Vitest projects); closed.
