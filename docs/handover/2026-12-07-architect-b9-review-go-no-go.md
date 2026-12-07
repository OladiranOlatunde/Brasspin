# B9 review, go/no-go checklist, STATUS refresh

**Lane:** architect · **Date:** 2026-12-07 · **Branch:** architect/b9-review-go-no-go · **Base:** main

## What changed and why
- `docs/architecture/review-b9-money-decisions.md`: Backend's B9 decisions checked against PRD §10.5.3, §10.6, §10.7, §10.8, US-11 and the `payment_confirmations`, `receipts`, `reliability_events` tables. Most are already decided by the PRD. **Three recommendations I gave the founder on 6 Dec were wrong** (partial payments summed; operator resolves disputes; founder-signed events cannot move money). The PRD governs; the earlier "approve B9 as recommended" request is withdrawn.
- `docs/architecture/go-no-go-2026-12-14.md`: all 79 release-gate rows with MET/OPEN/N/A and evidence. Verdict if held today: NO-GO (22 MET, 56 OPEN, 1 N/A).
- `docs/STATUS.md` refreshed to `main` at `14a6e7f`.

## What I ran and saw
- Read the PRD sections above and the release-gate refresh. Checked `origin/main` file existence, GitHub check-runs for `14a6e7f` (all success), and PR states.
- `pnpm vitest run tests/invariants`: 77 passed. Nothing else run (documentation).
- Not done: I did not re-run the application or its tests; rows not re-checked keep the 5 Dec evidence and say so.

## Open issues and risks
- #109, #110 and #117 show "merged" but went into stack bases, not `main`. Same mistake as #88, #91, #92. Recovery PR #134 is open.
- The B9 founder questions reduce to three (receipt on silence, mark-paid correction, two logged defaults).

## Decisions needed
Founder: the three B9 questions. Whether launch offers are flat-fee if event ingest is not built in time.

## Next steps
Refresh the go/no-go file after each merge wave. Review #134 and the invite and pass schemas when Backend updates 0010.

## Addendum, 7 December (later): refresh against `main` cd4cea5 and review of #139 and #142

**Changed:** `docs/STATUS.md` rewritten; 13 rows of `go-no-go-2026-12-14.md` re-evidenced (P-05, P-06, D-06, G-04, G-06, G-08, H-06, N-01, N-02, N-03, N-05, S-01, S-16). Count now 26 MET, 52 OPEN, 1 N/A.
**Ran:** `pnpm lint` (no errors), `pnpm typecheck` (no errors), `pnpm vitest run` (148 files passed, 1 skipped; 5842 tests passed, 7 expected fail, 116 todo). Not run: DB tests, Playwright, `pnpm build`.

**Review of #139 (B-0, pg driver), read-only:**
- The design is sound: lazy pool cached per URL, URL never logged, pool settings are named constants, `db.batch` becomes `db.transaction` at four sites, `pg` becomes a runtime dependency and the Neon driver is removed (`package.json` diff: one swap).
- ADR-041 is *proposed* and moves `src/middleware.ts` to `runtime: "nodejs"`. Next is `^15.5.29`, where Node middleware is stable. **Risk I could not check:** I did not run `pnpm build`, and the CI result for #139 had not reported when I read it. Merge only after `checks` and `db` are green; that job is what proves the middleware compiles.
- Unverified claim in the ADR: that the 121st request gets a 429 (test `src/middleware.db.test.ts` exists; I did not run it).
- The founder needs to approve ADR-041 (it amends ADR-037).

**Review of #142 (B-1), read-only:**
- ADR-042 lists the tenant tables; the six I spot-checked exist in `src/db/schema`. Its recommendation (waive RLS for the soft launch, with a founder-written date, then migrate) matches mine.
- **`secret-scan` fails on #142.** The likely cause is the test fixtures `seal-test-secret-0123456789abcdef`, `another-secret-0123456789abcdef!`, `runner-seal-secret-0123456789abc`, `old-secret-…` and `new-secret-…` (the same pattern as the two earlier hits). I did not run gitleaks, so this is a guess. Fix for Backend: use low-entropy fixtures such as `"s".repeat(40)`. Do **not** add `.gitleaksignore` entries without the founder's explicit approval.
- #142 is not on `main`, so S-01 stays OPEN.

**Not done:** closing #123 (waits for #136 to merge, and the founder's approval of the text changes). Reviewing the B-9 schemas: none exist yet. #126 and #134 are merged; `main` CI is green on `cd4cea5`.
