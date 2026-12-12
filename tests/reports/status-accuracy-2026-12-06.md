# QA check of `docs/STATUS.md` (architect/status-merge-order, 8f38983)

Checked 6 Dec 2026 against `origin/main` at `60fb648`, the GitHub check-runs API and the open PR list. QA wrote no STATUS file: the Architect's exists on that branch, so this lists corrections only.

## Confirmed (I ran the check)

| Claim | Evidence |
|---|---|
| `main` is `60fb648` (merge of #105) | `git log origin/main -1` |
| `checks`, `db`, `secret-scan` all success on main | check-runs API, 3 of 3 `success` |
| Migrations `0000`–`0005` on main; `0006`–`0010` only on open branches | `git ls-tree` on main and on `backend/flags-guard` |
| 111 test files on main | `git ls-tree -r origin/main -- src tests`, `*.test.ts(x)`: 111 |
| 34 ADRs on main | `docs/adr` has 35 entries, one is README |
| Playwright, Lighthouse and k6 are not in CI | `.github/workflows/ci.yml` has no step for any of them |
| No pricing, invite or accept screen on main | `git ls-tree` on main, paywall, designer and flags-guard branches: none |
| Invite, pass and flag API routes are not on main | routes exist only on `backend/flags-guard` |

## Wrong or stale (fix before this merges)

1. **#116 is closed, not merged and not open.** STATUS §2 lists it as an open green PR. `gh api pulls/116` returns `closed`, `merged: false`. The flags code that is on the stack lives in #126 (`backend/flags-guard`), and `src/config/feature-flags.ts` is already on main.
2. **"Not run anywhere: `pnpm build`"** is wrong. The `checks` job runs `pnpm build` (`ci.yml`, "Build" step, with `APP_ORIGIN` set). It is green on main. What was not run is a build in this QA environment.
3. **ADR numbering collides.** Main already has `ADR-034-wrapper-links-302-to-link-page`. The invite-first ADR in #112 is also numbered ADR-034 (proposed). STATUS §3 cites "ADR-038, ADR-035, ADR-039" for the pricing and invite work; those files are not on main and I did not confirm them on any branch. The Architect should state the final numbers.
4. **#127 is no longer "not checked":** `checks`, `db`, `secret-scan` all success. #120 and #122 are also green. #121 and #128 have no CI because their base is not `main`.
5. **Test counts are stale for the stack.** On `qa/invite-and-flags` (#121) the local run was 137 files, 5523 tests passed, 118 todo, with 7 expected-failure pins. #128 adds two database test files (invite abuse: 23 passed, 2 expected-fail; pass webhooks: 47 passed).

## Not verifiable here

- Whether #64–#70, #83, #98, #107, #115 and #111 are still green: not re-read.
- Whether Polar's written approval (D-29) exists: it is a founder item, not in the repository.
- Pass webhook signature scheme against a live Polar delivery: UNVERIFIED (tests use an independent Standard-Webhooks implementation, not a real delivery).
