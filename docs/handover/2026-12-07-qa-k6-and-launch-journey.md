# k6 script for invites and statements; launch journey kept skipped (PR to follow)

**Lane:** qa · **Date:** 2026-12-07 · **Branch:** qa/k6-and-e2e-skeleton · **Base:** main

## What changed and why
- `tests/k6/invite-and-statement.js`: k6 script for the invite lookup (unknown and malformed tokens) and, when `STATEMENT_URL` is set, a statement read. No latency budget is written in: none is set in the PRD, so one comes in through `P95_MS` and is not invented. The statement scenario is skipped unless a URL is given, because no statement endpoint exists.
- `e2e/launch-journey.spec.ts`: the launch journey (invite → accept → deliver → tracking click → statement → mark paid → receipt → completed), with flags off and on, as skipped tests. The file header lists every missing step as found on main on 7 Dec 2026. It does not fake any step.

## Files
`tests/k6/invite-and-statement.js`, `e2e/launch-journey.spec.ts`, this file.

## What I ran and saw
- k6: **RUN: NOT DONE.** There is no k6 binary here and no computer attached (`list_computer_folders` returned no folders). Only a syntax check: `node --input-type=module --check` passed. H-02 stays open.
- `pnpm exec playwright test --list e2e/launch-journey.spec.ts`: 4 tests listed (2 flag states × 2 projects), all skipped by design.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: see the PR body.

## Open issues and risks
The 429 answers from the per-IP lookup limit are expected from one address; the script accepts 404 and 429 and fails on anything else. A real run needs several source addresses or a raised limit in staging to measure the 404 path.

- **Real race in the invite pending cap (Backend, found while running the suite).** `src/server/invites/service.db.test.ts > pending cap > concurrent creates cannot exceed the cap` fails about 1 run in 6 on a full suite: `expected 11 to be less than or equal to 10` (seen in run 6 of 14 here, and once before in about 10). It is not the harness. `createInvite` in `src/server/invites/repository.drizzle.ts` checks the cap on a snapshot, inserts, then ranks the new row by `(created_at, id)` and withdraws it if it is past the cap. The ranking can miss a lower-ranked invite that commits after a higher-ranked one has already ranked itself, so both stay and 11 are pending. `created_at` comes from the app clock, not the commit order, so this can happen in production with near-simultaneous requests. Impact is small (the cap is an abuse limit, 10 per offer; one extra), but the test is correct and I did not loosen it. A lock on the offer row (or an advisory lock per offer) held across the check and insert would close it. I have not written a fix (not my lane) and have no deterministic reproduction, only the failure rate above.

## Decisions needed
A p95 budget for the invite lookup and statement read (Architect or founder). Without one the script cannot pass or fail on latency.

## Next steps
Run k6 on a machine with the binary. Un-skip the journey when the statement, mark-paid and receipt steps exist and a sign-in hook is available.
