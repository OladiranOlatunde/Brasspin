# Status of what exists

**As of:** 7 December 2026, `main` at `cd4cea5`. CI `checks`, `db` and `secret-scan` all `success` on that commit (GitHub check-runs API, read 7 Dec).
**Evidence:** file reads and `find`/`grep` on that commit, the GitHub PR and check-runs APIs. I did not run the app. Nothing here is deployed. Nothing has been run in production.

Levels follow `AGENTS.md` §14: implemented → tested → locally verified → CI verified → reviewed → merged → deployed → production verified. The level shown is the highest one reached. "CI verified" means the three jobs passed on the merge commit, not that every acceptance bullet has a test. The row-by-row launch view is `docs/architecture/go-no-go-2026-12-14.md`.

## 1. On `main`

| Area | What is on main | Level | Not on main / not verified |
|---|---|---|---|
| Database | 11 migrations, `0000` to `0010` (`drizzle/`), including `0008` live-check columns, `0009` invite-first, `0010` passes. Driver is still `@neondatabase/serverless` over HTTP (see §2, #139) | merged, CI verified (`db` job runs them against Postgres) | The HTTP driver cannot reach Render Postgres. No row-level security (OQ-49, ADR-042 proposed in #142) |
| Domain logic | Deal and offer state tables, settlement engine, canonical JSON and terms hash, offer and application validation, tracking | merged, CI verified | `disputed` exits (creator resolves → `completed`, founder resolves → `completed_unacknowledged`) are not in `src/server/domain/states/deal.ts` |
| API routes | 33 `route.ts` files: offers, applications (accept, decline), startups, auth, deals confirm, deliverables (draft, approve, changes, fix, resubmit, posts, extension), invites (read, accept, decline, stop; create, resend, revoke), passes (create, read, seats, operator grant), `/api/webhooks/polar`, `/api/flags`, `/api/cron/tick` | merged, CI verified | No route for statements, mark-paid, disputes, receipts or event ingest (B9). Polar webhook shape not checked against a real sandbox event |
| API: statement and payment handshake | `GET /api/v1/deals/{id}/statement`, `POST .../statement/mark-paid`, `POST .../acknowledge`, `POST .../dispute`; documented in `docs/api/` | GET statement: locally verified (this PR, not yet merged); the three POSTs: merged on main, documented here | `docs/api/receipt.md` describes `GET .../receipt`, which is in open PR #178 and not on main. No `revise`, no pre-payment statement acknowledge, no dispute-resolve route |
| Passes | Campaign and Founding Annual passes, `FOUNDING_ANNUAL_MAX_DEALS` = 30, `pass_deals_used` check in `src/server/passes/service.ts` | merged, CI verified | Polar sandbox products do not exist. Comp-pass operator path exists as a route; its 10-pass cap is not confirmed |
| Flags | `BOARD_ENABLED` and `APPLICATIONS_ENABLED`, default off (`src/config/feature-flags.test.ts`), feature gate, UI gating | merged, CI verified | Board and applications not run in a browser |
| Tracking links | `/try/[code]`, `/go`, `/link` | merged, CI verified | p95 under load never measured (H-02) |
| Security | Same-origin check, Postgres rate limiter, Idempotency-Key, Permissions-Policy and public-page limit (#107), apply limit (#83) | merged, CI verified | #48 (URL safety) is open; QA pins record the remaining bypasses. Stored invite responses still hold the private link until #142 merges |
| Frontend screens | `/pricing`, creator and founder deal, deliverable, statement, payment, dispute, receipt and results pages, public offers, `/r/[id]`, `/c/[handle]`, sign-in, preview screens for invite states | merged, CI verified (unit, render, structure) | **No public `/invite/[token]` page.** Deal screens run on sample data until B9 routes exist. Public offer reads still mock data (#98 open). No axe, keyboard, screen-reader or Lighthouse run |
| Tests | 161 test files under `src` and `tests` (`find`). Invariants: money, brand name, tokens, banned words (K3) | CI verified | Playwright journeys, axe, Lighthouse and k6 never run |
| CI | `ci.yml`: `checks` (lint, typecheck, test, `pnpm build`), `db`, `secret-scan`; runs for every PR base (#132) | merged | |
| Docs | PRD, FES-001, 39 ADRs (001 to 039), architecture docs, runbooks | merged | ADR-040 to ADR-042 are proposed, in open PRs |
| Env | `.env.example` lists the nine stack variables (BOARD_ENABLED, APPLICATIONS_ENABLED, CRON_SECRET, INVITE_HASH_SECRET, POLAR_*, YOUTUBE_API_KEY) | merged | `PASS_CHECKOUT_ENABLED`, `PASS_SELLER_NAME`, `PASS_REFUND_URL` are not listed; no test ties `env.ts` to `.env.example` |

## 2. Open PRs (all base `main`; read 7 Dec)

| PR | What | State |
|---|---|---|
| #139 | B-0: `pg` pool replaces the Neon HTTP driver, middleware on the Node runtime (ADR-041 proposed) | draft, mergeable; CI had not reported when I read it. **Launch blocker for Render hosting** |
| #142 | B-1: seal stored invite responses, cross-tenant tests, ADR-042 (RLS, decision needed) | draft; **`secret-scan` failed**; `checks` and `db` not reported |
| #138 | `/pricing` pilot cards | draft |
| #140, #141, #128 | QA: banned-copy gate, pass refund regressions, invite and webhook tests on Postgres | draft |
| #135, #136, #137, #118, #123 | Architecture, ADR-040, ops, release gate, handover consolidation | #135, #136, #137 clean when read; #123 and #118 not re-read |
| #98 | Wire public offer reads to the API | open |
| #48 | URL safety fixes | open |
| #65 to #69 | Ops: deploy guide, k6, runbooks, dependency audit, threat model | draft |

Merged since the last status: #124, #125, #126, #130, #131, #133, #134, #132, #121, #127, #119, #122, #120, #107, #83.
Closed unmerged: #95 (the $39 listing paywall).

## 3. Not built anywhere

- B9: statements, mark-paid, disputes (and their state exits), receipts API, reminders and overdue, event ingest.
- `/invite/[token]` public page and its API client.
- Polar sandbox products and a live checkout.
- Row-level security.
- Legal pages (drafts exist outside the repository for the founder's review; counsel review not done).

## 4. Known gaps and blockers

- Founder decisions open: RLS waiver or build (ADR-042), `@axe-core/playwright` approval, Polar sandbox products, B9 defaults, text changes for ADR-040.
- Not run anywhere: Playwright, axe, Lighthouse, k6. Agents cannot run `pnpm build` in their environment; the CI `checks` job does.
- Real defects pinned as expected failures: `it.fails` in `tests/**`.
