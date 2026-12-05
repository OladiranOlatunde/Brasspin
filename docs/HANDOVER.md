# QA handover

## QA round follow-ups

- A1: Removed SM-DEF-01's `it.fails` pin and defect annotation on the `backend/dedupe-canonical` stack; replaced the harness sanity probe with an unrelated unreachable transition. PR #84 is stacked on #73. `git diff --check` passed. Vitest, lint, typecheck and full test suite were not run because dependencies are unavailable in this environment (`pnpm` cannot create `/home/agent/.local/share/pnpm`).
- A2: Task 1 (`qa/vitest-jsx`) was resolved by merged PR #50 (Vitest projects); closed.
- A3/A5: Updated the PR #60 security review to map F-01 through F-07 to replacement PRs #61, #62, #81, #58, #78 and #59. The replacements are open; original-pin runs were not performed in this pass, so none is newly marked independently verified. PR #25's old no-file security review is no longer needed as a standalone review; the founder owns closing it.
- A4: Updated PR #74 with the exact request `@axe-core/playwright@^4.10.2`, rationale, and explicit not-run status for browser specs. The structural audit and Playwright specs already exist on that branch.
- A7: PR #86 adds R10/R19 settlement tests, replaces the resolved GAP-07/GAP-11 TODOs, and keeps OQ-63 as `it.fails`.
- B1: Reviewed Backend PR #85 and added the missing cross-tenant DB test as an expected failure in stacked PR #89 (OQ-49 still open).
- B3: PR #87 adds URL canonicalization cases for private numeric/IP aliases and DNS aliases, with the unresolved SSRF cases pinned as expected failures.
