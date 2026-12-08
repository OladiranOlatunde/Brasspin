# Status of what exists

**As of:** 7 December 2026, `main` at `c1cdfb7` (merge of #111, idempotency and `canon_version`).
**Evidence:** `git ls-tree` and file reads on that commit; the three CI jobs (`checks`, `db`, `secret-scan`) all `success` on that commit (GitHub check-runs API, read 6 Dec). Nothing here is deployed. Nothing has been run in production.

Levels follow `AGENTS.md` §14: implemented → tested → locally verified → CI verified → reviewed → merged → deployed → production verified. The level shown is the highest one reached. "CI verified" means the three jobs passed on the merge commit, not that every acceptance bullet has a test.

## 1. On `main`

| Area | What is on main | Level | Not on main / not verified |
|---|---|---|---|
| Database | 8 migrations, `0000` to `0007` (`drizzle/`). Schemas: `auth`, `identity`, `offers`, `deals`, `ledger`, `tracking`, `platform` (`src/db/schema/`) | merged, CI verified (`db` job runs them against Postgres) | Migrations `0008` (live-check columns), `0009` (invites) and `0010` (passes) are on the open Backend stack only |
| Domain logic | Deal and offer state tables (`src/server/domain/states`), settlement engine (`src/server/domain/settlement`), canonical JSON and terms hash (`canonical-json.ts`, `terms-hash.ts`), offer and application input validation, tracking (`src/server/domain/tracking`) | merged, CI verified | `canon_version` is not stored on main |
| API | `/api/v1/offers` and `/api/v1/offers/[offerRef]`, `/api/v1/applications` (+ `[applicationId]`), `/api/v1/startups/me`, `/api/v1/auth/[...nextauth]` | merged, CI verified | No route for creator confirmation, deliverables, extension requests, statements, payment handshake, receipts, invites, passes or flags |
| API: statement and payment handshake | `GET /api/v1/deals/{id}/statement`, `POST .../statement/mark-paid`, `POST .../acknowledge`, `POST .../dispute`; documented in `docs/api/` | GET statement: locally verified (this PR, not yet merged); the three POSTs: merged on main, documented here | `docs/api/receipt.md` describes `GET .../receipt`, which is in open PR #178 and not on main. No `revise`, no pre-payment statement acknowledge, no dispute-resolve route |
| Tracking links | `/try/[code]` (R20 302 for wrapper mode), `/try/[code]/go`, `/try/[code]/link` | merged, CI verified | p95 under load never measured (release gate H-02) |
| Security | Same-origin check (`src/server/http/same-origin.ts`, ADR-026), Postgres rate limiter (`src/server/rate-limit`) | merged, CI verified | URL safety fixes (#48 is open; QA pins in `tests/security` record the remaining bypasses, e.g. nip.io, sslip.io, localtest.me), Idempotency-Key (OQ-56), Permissions-Policy and public page limit (#107), no Origin-less mutation rule (OQ-60) |
| Frontend screens | Component folders for: alert preferences, creator kit, creator profile, dashboards, deliverables, disputes, flows, offers, payment handshake, PWA shell, rebook, receipts, results, statements, wrapper | merged, CI verified (unit, render, structure tests) | Public board and offer pages read **mock data**: the API wiring is #98 (open). No rendered-browser accessibility run (axe, keyboard, screen reader) on any screen. No Lighthouse run |
| Tests | 111 test files under `src` and `tests` (find on main). Invariants: money (no floats), brand name, tokens only, banned words (K3) | CI verified | `pnpm build` runs in the `checks` job and was green on the last `main` commit I read (QA corrected an earlier claim here). Playwright journeys, axe, Lighthouse and k6 have not been run |
| CI | `.github/workflows/ci.yml`: `checks` (runs lint, typecheck, test and `pnpm build`), `db`, `secret-scan` | merged | CI does not run on PRs whose base is not `main`, so the stacked PRs show no checks |
| Docs | PRD, FES-001, 34 ADRs (001 to 034), architecture docs, launch copy, runbooks (disputes, launch day, support) | merged | `docs/STATUS.md` is new in this PR |

## 2. Built but not on `main` (open PRs, all draft or unmerged)

Base branch is shown because a merge into a base that is not `main` leaves the work off `main` (this happened to #88, #91 and #92).

| PR | Base | What | Last known CI |
|---|---|---|---|
| #111 | merged | Idempotency-Key and `canon_version` (migrations 0006, 0007): **now on `main`** | merged |
| #115 | `main` | Same tree as #111. **Close it**, do not merge | duplicate |
| #106 → #108 → #109 → #110 → #117 | each on the previous; #106 on `backend/canon-version` | Creator confirms terms; tick; deliverables; extension requests; YouTube live check | #106 green; later ones not rechecked here |
| #124 → #125 → #126 → #130 → #131 | stacked on #117 | Invite-first, passes, flags guard, flag gating in the UI, dead-end link removal | no checks run (base is not `main`) |
| #116 | closed | Flags code was folded into #126 | closed unmerged |
| #83, #107 | `main` | Apply rate limit; Permissions-Policy and public-page limit | #107 green when last read |
| #98 | `main` | Wire public offer reads to the API | green when last read |
| #95 | `main` | Paywall for the $39 listing. **Contradicts the 5 Dec pricing decision**; to be closed | green, but wrong product |
| #119, #122 | `main` | Pricing and invite design spec; design review | green (QA report) |
| #64 to #70 | `main` | Emails, deploy guide, k6, runbooks, dependency audit, threat model, seed | running at last check |
| #84, #86, #87, #120, #121, #127 | mostly `main` (#121 on `backend/flags-guard`) | QA tests and fixes | green when last read, except #127 not checked |

## 3. Not built anywhere

- Pricing page, invite flow screens, creator accept screen (specified in #119, ADR-038, ADR-035, ADR-039).
- Polar checkout and webhook (Backend's #125 is stacked and unreviewed).
- Hiding the board and apply queue in the UI (flags exist in #116; the screens do not read them yet).
- Legal pages (terms, privacy, refunds). Drafts for the founder's review are held outside the repository.

## 4. Known gaps and blockers

- Release gate: `docs/architecture/release-gate.md` (on main) and its refresh in #118. Open founder items are Polar written approval for the passes (given 6 Dec: D-29), hosting choice (ADR-033, OQ-78), legal pages and OQ-80 (annual pass value).
- Real defects pinned as expected failures in tests: see `tests/**` for `it.fails`; QA reports 23 to 24.
- Not run anywhere: Playwright, axe, Lighthouse, k6. Agents cannot run `pnpm build` in their environment; the CI `checks` job does.
