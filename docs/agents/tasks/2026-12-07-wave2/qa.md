# QA: pins, isolation, journeys, performance, copy

Read the README here first. Rulings 3, 12, 13 apply. Your five green PRs (#128, #140, #141, #143, #145) are noted; the architect asks for the following.

1. **Independent re-runs.** After each Backend PR merges to `main`, rerun the full DB suite on a clean database and report counts. Run the invite cap test 20 times in a row after Backend 1's lock fix and report how many passed.
2. **Flip pins as fixes merge:** live-check 55 s budget (#141), invite cap race, not-open invite headers, dark ring (confirm Frontend's flip), "best" copy.
3. **Cross-tenant:** deals and statements, mark-paid, disputes, receipts and ingest as each route lands. After RLS lands, add database-level tests as the application role (the database must refuse), for every table group.
4. **Journey E2E:** turn the skipped launch journey in #143 into a real run as steps land. The money steps (statement, mark-paid, acknowledge, receipt, dispute, silence) get tests the day each exists. List what is still skipped and why.
5. **Ingest tests:** signature, replay, skew, duplicate, oversize at the cap, rate limit with `Retry-After`, wrong origin.
6. **Polar sandbox tests** when the products exist; NOT RUN until then.
7. **k6:** p95 ≤ 300 ms for the invite lookup and statement read at 20 requests per second (ruling 13). Run it where a k6 binary exists (Ops) and report numbers, or NOT RUN.
8. **Axe and keyboard review** of Frontend's runs; you own the contrast pins.
9. **Copy gate** over the legal pages, pricing, FAQ, email and outreach copy as Content commits them. K3 wording gate over statements and receipts.
10. **CI report** after every wave: for each open PR the three jobs, only as seen.
