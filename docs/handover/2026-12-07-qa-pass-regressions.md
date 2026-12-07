# Pass refund regressions and the live-check time budget pin (PR to follow)

**Lane:** qa · **Date:** 2026-12-07 · **Branch:** qa/pass-regressions · **Base:** main

## What changed and why
An automated reviewer raised four findings on the passes and the YouTube tick step. I checked each against the code on `main` and on real Postgres.
- Annual pass deal limit not enforced: already enforced on main (`checkDeal` counts deals against the stored `deal_limit`; Backend's own DB tests cover the 31st deal). Not re-tested here. Whether two simultaneous accepts at limit-1 can both pass is NOT tested; see open issues.
- Seat reuse after an annual refund failed on `startups.founding_partner_number`: fixed on main. New regression test: refund frees the seat and the startup's number, the next founder takes the same seat and number.
- Refund of a rejected duplicate order took the first order's pass: fixed on main in two places (service and SQL). New regression tests; each guard alone holds.
- Live check could run past the 55-second tick budget: real. `runLiveChecks` never re-reads the clock. Pinned as an expected failure.

## Files
`tests/db/pass-regressions.db.test.ts`, `tests/tick/live-check-time-budget.test.ts`, this file.

## What I ran and saw
- `pnpm exec vitest run tests/db/pass-regressions.db.test.ts` with local Postgres 16: 3 passed.
- Mutations: removing the service guard alone: 3 passed (the SQL guard still holds). Removing both guards: 1 failed. Making the badge release a no-op: 1 failed. Sources restored (`git status` showed only the new files).
- `pnpm exec vitest run tests/tick`: 2 passed, 1 expected fail.
- `pnpm lint`: clean. `pnpm typecheck`: clean. `pnpm test` with local Postgres: 147 files passed, 5490 tests passed, 9 expected fail, 53 todo.

## Open issues and risks
- The live-check pin assumes the fix reads the injected `now`. If Backend bounds the batch another way (a deadline argument), rewrite the pin to match, keeping the acceptance: no more than the tick budget plus one request.
- Concurrent accepts against a pass at its deal limit: the check counts, then acts, in separate statements. Untested.

## Decisions needed
None.

## Next steps
Backend: bound `runLiveChecks` by the tick budget. QA: flip the pin; test concurrent accepts at the limit.
