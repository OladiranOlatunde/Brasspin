# Handover

**Consolidated 5 December 2026 (Architect) against `origin/main` at `fd538cb`.** This is the one handover file. It merges the entries that were on `main` with the entries that existed only on branches and open pull requests, so the next PR does not conflict with every other one on the same appended section. Entry text is copied unchanged from its source. This consolidation did **not** re-run any check: every "tests run" line is what the author reported at the time, not a result observed today.

**State** is as of 5 December 2026, from `git merge-base --is-ancestor` and `gh pr list`: *On main* (the section is in `origin/main`), *PR open* (PR base is `main`), or *Stacked only* (the PR's base is another branch, so merging it does not put the code on `main`; see `docs/architecture/release-gate.md` section 1). A squash-merged branch can show *On main* even though its tip is not an ancestor of `main`; the section being in the file is the test.

**Proposal, not yet a rule:** write the entry in the PR description and append it here *after* the merge. Today every PR appends to the end of this file, which is why the same section conflicts in a dozen open PRs.

## Index

| Entry | Source | State |
|---|---|---|
| frontend/a11y-pass (B5) | `origin/main` | On main |
| 5 Dec 2026: Backend round 3, part A and B1 (Claude Code, Backend Engineer) | `origin/main` | On main |
| 2026-12-05 — PR #75 apply form completion (US-04, R21–R23) | `origin/main` | On main |
| 2026-12-05 — PR #76 wrapper route (US-07, R20) | `origin/main` | On main |
| A4 — PR #79 deliverables | `origin/main` | On main |
| A6 — PR #63 environment example | `origin/main` | On main |
| frontend/statements-ui (B1) | `origin/main` | On main |
| frontend/dispute-ui (B2) | `origin/main` | On main |
| PR #94 verification refresh — 5 Dec 2026 | `origin/main` | On main |
| 5 Dec 2026: Backend round 3, B2 to B6 (Claude Code, Backend Engineer) | PR #106 (`backend/confirm-terms`) | Stacked only (base is `backend/canon-version`) |
| 5 Dec 2026: B7 security remainder (Claude Code, Backend Engineer) | PR #107 (`backend/security-remainder`) | PR open |
| 5 Dec 2026: B8 tick (Claude Code, Backend Engineer) | PR #108 (`backend/tick`) | Stacked only (base is `backend/confirm-terms`) |
| 5 Dec 2026: B9 US-06 deliverables (Claude Code, Backend Engineer) | PR #109 (`backend/deliverables`) | Stacked only (base is `backend/tick`) |
| 5 Dec 2026: B9 F-45 deadline extension requests (Claude Code, Backend Engineer) | PR #110 (`backend/extension-requests`) | Stacked only (base is `backend/deliverables`) |
| 5 Dec 2026: E feature flags BOARD_ENABLED and APPLICATIONS_ENABLED (Claude Code, Backend Engineer) | PR #116 (`backend/feature-flags`) | PR open |
| 5 Dec 2026: D YouTube-only post-live check (Claude Code, Backend Engineer) | PR #117 (`backend/youtube-live-check`) | Stacked only (base is `backend/extension-requests`) |
| frontend/paywall (B3) | PR #95 (`frontend/paywall`) | PR open |
| frontend/pwa (B4) | PR #96 (`frontend/pwa`) | PR open |
| PR #96 verification refresh — 5 Dec 2026 | PR #96 (`frontend/pwa`) | PR open |
| frontend/wire-api (B6) | PR #98 (`frontend/wire-api`) | PR open |
| frontend/creator-profile (B7.1) | PR #99 (`frontend/creator-profile`) | PR open |
| frontend/results-page (B7.2) | PR #100 (`frontend/results-page`) | PR open |
| frontend/payment-handshake (B7.3) | PR #101 (`frontend/payment-handshake`) | PR open |
| frontend/receipts (B7.4) | PR #102 (`frontend/receipts`) | PR open |
| frontend/rebook (B7.5) | PR #103 (`frontend/rebook`) | PR open |
| frontend/creator-kit (B7.6) | PR #104 (`frontend/creator-kit`) | PR open |
| frontend/alert-preferences (B7.7) | PR #105 (`frontend/alert-preferences`) | PR open |
| A7 — PR #64 email templates | PR #64 (`gpt/emails`) | PR open |
| A8 — PR #65 hosting options | PR #65 (`gpt/deploy-guide`) | PR open |
| A9 — PR #66 k6 check | PR #66 (`gpt/k6`) | PR open |
| A9 — PR #67 ops runbooks | PR #67 (`gpt/ops-runbooks`) | PR open |
| A9 — PR #68 dependency audit and licences | PR #68 (`gpt/dependency-audit`) | PR open |
| A9 — PR #69 threat model | PR #69 (`gpt/threat-model`) | PR open |
| A9 — PR #70 development seed | PR #70 (`gpt/seed`) | PR open |
| QA round follow-ups | PR #84 (`qa/state-machine-followup`) | PR open |
| 5 December — Designer / Content: pricing and invite-first | PR #119 (`designer/pricing-and-invite`) | PR open |
| QA: 5 Dec 2026 founder-decision queue (A to F) | PR #122 (`qa/design-review`) | PR open |

---

# Entries on main

## frontend/a11y-pass (B5)

- Fixed UX-A11Y-01: public not-found EmptyState can render as the page's `h1`; apply not-found inherits the fixed page.
- Fixed UX-A11Y-02: empty Card headings default to `h2` under dashboard page `h1`s. The public offers results section opts into `h3` because its parent section is `h2`.
- Updated component render assertions for page-level EmptyState and Card heading levels.
- Needs another lane: QA should rerun the pinned 12 dashboard scenarios and flip UX-A11Y-01 and UX-A11Y-02 if their checks pass. Full checklist keyboard, screen reader, zoom/reflow, contrast and axe passes remain QA-owned.

## 5 Dec 2026: Backend round 3, part A and B1 (Claude Code, Backend Engineer)

**State when I started.** `main` (2528aa3) was red: `pnpm typecheck` failed with 7 errors in `src/server/applications` after #77 (R3) made four offer columns nullable. #72 and #77 were both already merged, so A2 ("fix on #77's branch") became a PR to main.

**Done**

| Task | PR | Status |
|---|---|---|
| A2 null handling after R3 | #82 | open, draft. Merge first: it turns main green |
| A3 retarget #78 to main, merge origin/main into its branch | #78 | retargeted, branch updated |
| A3 application limit 20/day/user | #83 | open, draft. STACKED on #78 and #82 |
| B1 real-Postgres tests | see PR list | open, draft. STACKED on #78 and #82 |

**Files (B1).** `src/db/db-harness.test-utils.ts`, `src/db/migrations.db.test.ts`, `src/server/{rate-limit,applications,startups,tracking}/repository.db.test.ts`, `package.json` and `pnpm-lock.yaml` (pg, @types/pg as devDependencies, approved).

**How to run the DB tests.** Any Postgres 16 where the URL user may `CREATE DATABASE` and `CREATE ROLE`:

```bash
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres pnpm exec vitest run
```

Each test file creates its own database, applies every migration in journal order, gives `bp_app` a test-only login, and drops the database after. Without `DATABASE_URL` vitest excludes `*.db.test.ts`.

**Verified against a real Postgres 16.15 (local, not CI).** Migrations 0000 to 0004 apply in order; `bp_app` gets 42501 on UPDATE, DELETE and TRUNCATE for the six append-only tables; the four receipts control columns are updatable and every other receipts column is not; the R3 CHECK refuses an incomplete non-draft and accepts a draft with all eleven columns null; migration 0003 applies over existing rows in every offer status; 40 concurrent counter increments give 40 distinct counts and exactly 20 pass a limit of 20; two simultaneous accepts for the last slot give exactly one winner; three racing for two slots give two. The race tests were mutation-checked: with the slot and status guards removed from the accept SQL they fail with `offers_slots_filled_le_total_check`, and the SQL was restored.

**Not verified.** The GitHub Actions `db` job itself (I ran Postgres locally, same major version, trust auth rather than password). Playwright. The Neon HTTP driver: the repositories run on `drizzle-orm/node-postgres` in the tests with a `batch` shim that is one transaction, which is what Neon's batch is, but it is not the Neon driver.

**SQL bugs found.** None in the accept, decline, startup or tracking SQL. One note: `createApplication` with an empty `audit` array throws from drizzle (`values() must be called with at least one value`). The service never passes an empty array.

**Risks and gaps**
- `docs/STATUS.md` does not exist in the tree (the instructions point to it). `docs/OPEN_QUESTIONS.md` exists at that path, and `docs/architecture/open-questions.md` is the one the standing rules name.
- The application routes now require `RATE_LIMIT_SECRET` and `DATABASE_URL` (fail closed with 500). Needs another lane: `.env.example`.
- The `bp_app` login in the tests is a test-only password. Production needs an operator to run `ALTER ROLE bp_app LOGIN PASSWORD ...` and to set `DATABASE_MIGRATION_URL` (not done here, ops lane).
- Part B2 to B9 are not started in this entry; see below as they land.

**Next steps.** B2 apply-fields, B3 wrapper-redirect, B4 idempotency, B5 canon-version, B6 confirm-terms, B7 security-remainder, B8 tick, B9 PRD order.

## 2026-12-05 — PR #75 apply form completion (US-04, R21–R23)

### What changed and why

Completed the remaining US-04 apply fields in the frontend: explicit angle choice (including “My own”), platform handle, free-text multi-select formats, up to three country codes, and the existing product-use, product-note, brand-deal, and one-sentence description inputs. The typed payload follows the posted Backend contract in PR #88. The angle and platform selections are checked against the offer data in the mock flow. The terms copy still follows R22 and the work-links label still follows R23.

The focus assertion in `apply-flow.render.test.tsx` already used `waitFor` on this branch. After the form changes, the file passed 20 consecutive runs, 13 tests per run.

### Files

- `src/components/copy/apply.ts`
- `src/components/flows/apply/apply-draft.ts`
- `src/components/flows/apply/apply-flow.tsx`
- `src/components/flows/apply/apply-form.tsx`
- `src/components/flows/apply/apply-limits.ts`
- `src/components/flows/apply/apply-payload.ts` and tests
- `src/components/flows/apply/apply-validation.ts` and tests
- `src/components/flows/apply/mock-applications.test.ts`
- `src/components/offers/mock-offers.ts`
- `src/components/offers/offer-types.ts`

### Checks run and observed

- `pnpm lint`, `pnpm typecheck`, and `pnpm test` could not reach their scripts through the environment's pnpm wrapper. With `XDG_DATA_HOME=/tmp/brasspin-pnpm-data`, the wrapper stopped during dependency preparation with `ERR_PNPM_IGNORED_BUILDS` for `esbuild@0.18.20`, `esbuild@0.25.12`, and `esbuild@0.28.2`. An initial `pnpm test` attempt also reported `ENOENT` creating `/home/agent/.local/share/pnpm`. Generated lockfile and workspace-file changes from the wrapper were removed; no dependency files are part of this task.
- `node_modules/.bin/eslint .`: exited 0, no output.
- `node_modules/.bin/tsc --noEmit`: failed with seven nullability errors in `src/server/applications/fake-repository.test-utils.ts` and `src/server/applications/service.ts` (`offer.slotsTotal`, `offer.platforms`, and `offer.deliverableType`). These files are Backend-owned; PR #82 addresses nullable offer handling.
- `node_modules/.bin/vitest run`: 84 files passed; 4,101 passed, 16 expected failures, 55 todo.
- `node_modules/.bin/vitest run src/components/flows/apply/apply-flow.render.test.tsx`, repeated 20 consecutive times: each run passed 1 file and 13 tests.
- `git diff --check`: clean.

### Open issues, risks, and decisions

- Backend PR #88 is stacked and not merged. Payload keys and field limits were matched to its PR description; an API integration check remains pending until that contract lands.
- PRD F-41 includes newsletter as a channel, while PR #88’s strict platform enum lists only YouTube, TikTok, Instagram, and X. The frontend follows the posted API enum for this request. Backend must reconcile newsletter support with the application contract; this feature remains a gap until then.
- `docs/STATUS.md`, requested at kickoff, is absent from `origin/main`; no implementation status document was available to update.
- `pnpm` script-level verification remains blocked by dependency build-script approval in this runtime. Direct local binaries were run as listed above.

### Exact next steps

1. Push the new commit to the existing `frontend/apply-fix` branch and update PR #75 with this report.
2. Backend resolves the PRD F-41 newsletter/platform contract mismatch and lands PR #88; re-check the application API contract before wiring the UI.
3. Backend merges or retargets the nullable-offer fix from PR #82 so `pnpm typecheck` can be re-run on a green base.

## 2026-12-05 — PR #76 wrapper route (US-07, R20)

### What changed and why

Added the public wrapper page at `/try/[code]/link`. It calls a server-only typed mock matching Backend PR #90's posted `loadWrapper` result shape, redirects direct-mode codes through `/try/[code]`, sets `noindex` and a canonical URL to `/try/[code]`, and renders the existing wrapper states without putting the campaign destination URL in the page data or HTML. The preview route remains development-only and noindex.

The EC-36 unavailable state is rendered by the existing `WrapperView`. The mock includes a frontend-only reachability status because PR #90 does not return one; the ADR-028 decision to leave T19 off remains in force.

### Files

- `src/app/try/[code]/link/page.tsx` and `page.render.test.tsx`
- `src/app/preview/wrapper/[state]/page.tsx`
- `src/components/wrapper/load-wrapper.ts`
- `src/components/wrapper/wrapper-load-view.ts`
- `src/components/wrapper/wrapper-metadata.ts`

### Checks run and observed

- `pnpm lint`, `pnpm typecheck`, and `pnpm test` were invoked; the Cloud `pnpm` wrapper stopped during dependency preparation with `ERR_PNPM_IGNORED_BUILDS` for esbuild. It did not reach those project scripts. Generated lockfile/workspace changes were removed.
- `node_modules/.bin/eslint .`: exited 0, no output.
- `node_modules/.bin/tsc --noEmit`: seven Backend nullability errors remain in `src/server/applications/fake-repository.test-utils.ts` and `src/server/applications/service.ts`; no wrapper-page errors.
- `node_modules/.bin/vitest run`: 87 test files passed; 4,160 passed, 16 expected failures, 55 todo.
- Focused wrapper and route tests: 4 files passed, 61 tests passed.
- `git diff --check`: clean.
- Not run: build, axe, Lighthouse, real browser or phone. The link-page LCP/JS budgets are not measured.

### Open issues, risks, and decisions

- Backend PR #90 is stacked and unmerged. Replace the typed mock with `loadWrapper` from `src/server/tracking/runtime.ts` after it lands, and reconcile any contract differences.
- PR #90 does not expose the EC-36 reachability state; ADR-028 keeps T19 off. The UI state is covered by mock data, but the production page cannot receive this state from the current Backend contract. Do not add a reachability fetch or alert without an approved SSRF design and ruling.
- The report form still has no Backend endpoint, and wrapper telemetry (`video_play`, `coupon_copied`) is not connected.
- `docs/HANDOVER.md` is also being added by PR #75 from its own main-based branch. Reconcile the entries by merging current `origin/main` into this PR after #75 merges; do not stack this PR on #75.
- `docs/STATUS.md` remains absent from `origin/main`.

### Exact next steps

1. Push this route update to `frontend/wrapper-page` and update PR #76 with the implementation report.
2. After PR #90 merges, replace the typed mock with Backend's loader and confirm the final return type and EC-36 signal.
3. After PR #75 merges, merge `origin/main` into this branch and reconcile both handover entries.
4. QA runs axe, a Lighthouse measurement and an end-to-end route check; report results against the 2.0 s LCP and 15 KB JS targets.

Merge update: both handover entries reconciled after #75 merged; current main merged into #76. Fresh CI verification pending.

## A4 — PR #79 deliverables

- Added the founder review screen at `/founder/deals/[dealId]/deliverables/[n]/review` for creator-reported view counts. It shows the creator-reported label, count, screenshot count, a three-day decision deadline, and accept/exclude controls. If the review window expires, the UI presents the PRD automatic exclusion outcome and disables a decision.
- Added `submittedOn` to the typed evidence sample so the deadline has an explicit start date. This remains sample-only until the API provides submission timestamps and records decisions.
- Confirmed the creator draft and post forms are routable at `/creator/deals/[dealId]/deliverables/[n]`; the existing deliverables render tests cover both forms.
- Checks: focused Vitest 3 files, 49 passed; full Vitest 88 files, 4327 passed, 16 expected-fail, 55 todo; direct ESLint passed; direct TypeScript reported 7 existing Backend nullability errors in applications code. `pnpm lint`, `pnpm typecheck`, and `pnpm test` each stopped during the wrapper's install step with `ERR_PNPM_IGNORED_BUILDS` for esbuild. No build run.
- Needs another lane: Backend review endpoint and persistent decisions; server-side enforcement of the three-day deadline; read model for evidence submission time and screenshot evidence; statement computation must apply accepted creator-reported numbers and show the excluded `would add` amount.

## A6 — PR #63 environment example

- Audited environment reads on `origin/main` and open Backend PR refs #81, #82, #83, #85, #88, #90, #91 and #92. The added Backend variables are `RETURN_TO_SECRET` and `RATE_LIMIT_SECRET`; both are present in `.env.example`. `DATABASE_MIGRATION_URL` and `DATABASE_URL` are read by Drizzle/runtime configuration and are present.
- Added the operator step for provisioning `bp_app` as a login in each environment after applying the role-grant migration. The password placeholder is explicitly set out of band; no real value is included. The file directs operators to keep local, preview, staging and production settings and secrets separate.
- `.env.example` also labels the Auth.js, tracking, CI, seed and k6 variables as required or optional for their use case. The seed and k6 variables are placeholders for their respective ops tasks and are not read by current application code on main.
- Checks: `pnpm lint`, `pnpm typecheck`, and `pnpm test` each stopped in wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript reported 7 existing Backend nullability errors in applications code; direct Vitest passed (83 files, 4,032 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: none for this `.env.example` change. Backend owns the role-grant migration and actual database provisioning.

## frontend/statements-ui (B1)

- Added founder and creator statement routes under their deal pages.
- Includes itemised lines, total, calculation details, revision history, founder revisions with a required reason and cent-valued adjustment, and creator acknowledgement.
- Founder revision controls close immediately after creator acknowledgement; statement versions remain visible in the session.
- Sample UI only. Backend statement reads/writes, durable versioning, real settlement data, actual due date/payment handshake, and persistence across roles are not implemented here.
- OQ-59 remains undecided; no integrity-correction UI was added.
- Needs another lane: Backend APIs and persistence for statements, revisions, acknowledgements, roles and audit history; QA coverage (tests/ is outside this lane).

### PR #93 verification refresh — 5 Dec 2026

- Merged current `origin/main` in merge commit `ec458b2`; resolved only the `docs/HANDOVER.md` add/add conflict by retaining both histories.
- `pnpm lint` with `HOME=/tmp/agent-home` and `PNPM_HOME=/tmp/agent-home/.local/share/pnpm` still stops during dependency setup on `ERR_PNPM_IGNORED_BUILDS` for esbuild. `gh run view --log-failed` was attempted for the previous CI run but GitHub returned HTTP 403 for its signed log archive.
- Direct equivalent checks on installed project binaries: ESLint passed; TypeScript passed; Vitest passed (101 files, 4,777 passed, 16 expected failures, 55 todo).
- Fixed lint findings: replaced statement float formatting and dollar conversion with integer-cent helpers; routed product name through `BRAND.name`; replaced direct cents addition with `addCents`.
- Added `addCents`, `parseUsdInput`, and `formatUsdInput` in a standalone money-helper commit (`572f3af`) with unit tests (8 passed). The UI fix and safe-indexing type fix are in the following task commit.

## frontend/dispute-ui (B2)

- Added founder and creator disputed-deal views with the ADR-010/ADR-027 exit copy, resolution reasons, receipt preview and sample state transitions.
- Sample UI only; persistent dispute endpoints and actual receipt generation remain backend work.
- No control is added to alter financial terms. Real transition authorization and audit state are not implemented in the frontend sample.
- Needs another lane: Backend dispute transition APIs, durable receipts, authorization and audit rows; QA tests for all disputed exits.

## PR #94 verification refresh — 5 Dec 2026

- Merged current `origin/main` in merge commit `feadd2d`; preserved the main handover log and appended the dispute entry.
- Direct ESLint passed; direct TypeScript passed; full Vitest passed (101 files, 4,774 passed, 16 expected failures, 55 todo).
- The original full test run found a hard-coded product name in `src/components/disputes/dispute-resolution.tsx`; it now imports `BRAND.name`. The full suite passed after the fix.
- pnpm wrapper check commands are being run with HOME and PNPM_HOME under `/tmp`; install currently stops at `ERR_PNPM_IGNORED_BUILDS` for esbuild. GitHub Actions log archive access returns HTTP 403; refreshed check status is pending after push.

---

# Entries from open and stacked pull requests (not on main)

## 5 Dec 2026: Backend round 3, B2 to B6 (Claude Code, Backend Engineer)

*Source: PR #106, branch `backend/confirm-terms`. State on 5 December 2026: Stacked only (base is `backend/canon-version`). Not on `main`.*

| Task | PR | Stacked on | Status |
|---|---|---|---|
| B2 apply fields (US-04, `angle_index`, migration 0005) | #88 | #85 | merged into `backend/db-tests` |
| B3 wrapper link 302 to `/try/[code]/link` (ADR-034) | #90 | #85 | open, draft |
| B4 `Idempotency-Key` (OQ-56, migration 0006) | #91 | #88 | open, draft. QA's `tests/security/auth-and-offers-review.test.ts` fails: it needs an `idempotency` dep |
| B5 `canon_version` (OQ-62, migration 0007) | #92 | #91 | open, draft |
| B6 creator confirms terms (R22, ADR-018, ADR-023) | see PR list | #92 and #90 | open, draft |

**B6 built.** `POST /api/v1/deals/{id}/confirm`, creator only (R22). One SQL statement moves `awaiting_confirmation` to `active`, writes one deliverable and one tracking link per `deliverablesTotal`, and an audit row. It applies only while `confirm_by` has not passed (inclusive). The frozen terms are verified under the stored `canon_version` first (INV-13). A repeat returns 200 with the same links. `expireUnconfirmed` (service and SQL) expires overdue deals and frees one slot each with a system audit row and no reliability event; B8 calls it from the tick. Link codes use `makeLinkCode([handle, offer slug], suffix)` and retry on a collision.

**Defaults taken, for the founder (not in the PRD):**
1. **Deliverable due dates (OQ-14).** The offer's `deliverable_schedule` is validated and discarded, and `offers` has no column for it. Deliverable N is due N x `DELIVERABLE_SPACING_DAYS` (7) days after the creator confirms. Titles are "Deliverable N". A stored schedule needs a data-model change, which needs approval.
2. **Reopening a `filled` offer.** Expiry frees the slot (`slots_filled - 1`), but the offer machine has no `filled` to `live` transition, so a filled offer stays `filled` and takes no new applications. Needs a `reopen` row in `states/offer.ts` (state machine, needs approval).
3. **Application status after expiry.** The PRD says the application becomes "expired_unconfirmed", but `APPLICATION_STATUSES` has no such value. The application stays `accepted`; the deal carries `expired_unconfirmed`. Adding the status is a data-model change.
4. **Confirm and idempotency.** The key is optional on confirm (it is not in the R15 required list), enforced when sent.

**Verification (B6, local Postgres 16.15).** 18 handler tests and 8 DB tests. Mutation check: removing the `confirm_by` gate from the SQL fails the window test, and the SQL was restored. Not verified: the GitHub `db` job, the Neon driver, Playwright.

**Needs another lane.** QA: `tests/security/auth-and-offers-review.test.ts` (idempotency dep). Frontend: a "Confirm these terms" action on `/deals/{id}`, which calls the endpoint above and reads `tracking_url` from the response. Architect: PRD API table lists no confirm route; `POST /deals/{id}/confirm` is my choice. Architect: index row for ADR-034.

**Next.** B7 security-remainder, B8 tick, B9 in PRD order.

## 5 Dec 2026: B7 security remainder (Claude Code, Backend Engineer)

*Source: PR #107, branch `backend/security-remainder`. State on 5 December 2026: PR open. Not on `main`.*

- **Permissions-Policy** added in `next.config.ts` (camera, microphone, geolocation, payment, usb, motion sensors, interest-cohort all off). The existing headers and the report-only CSP are unchanged.
- **Public-page limit** (120/min/IP) in `src/middleware.ts`, logic in `src/server/rate-limit/public-pages.ts`. Routes: `/`, `/offers`, `/offers/{slug}`. Counts GET and HEAD only. Fails open. See ADR-037 (proposed).
- **No `force-dynamic` or `no-store` outside the API and `/try`.** `grep -rn "force-dynamic\|no-store" src/app` finds only `src/app/api/**` and `src/app/try/[code]/**`; the middleware adds no headers when it allows a request.
- **`x-forwarded-for` trust** recorded in `public-pages.ts` and ADR-037: assumes Vercel (or a proxy that overwrites it).
- The limiter core was split into `limiter-core.ts` (no crypto import, key derivation injected) and `limiter.ts` (same exports as before, Node key). Existing callers are unchanged.

**Needs another lane.** QA: `tests/security/auth-and-offers-review.test.ts` has `it.fails("F-03 sets Permissions-Policy")`, which now fails because the header exists. Flip it to a plain `it`. Ops: `RATE_LIMIT_SECRET` and `DATABASE_URL` must be set for the middleware to count anything (it does nothing without them). `.env.example` lists `RATE_LIMIT_SECRET` (not mine to edit).

## 5 Dec 2026: B8 tick (Claude Code, Backend Engineer)

*Source: PR #108, branch `backend/tick`. State on 5 December 2026: Stacked only (base is `backend/confirm-terms`). Not on `main`.*

`POST /api/cron/tick` (PRD 10.11), bearer secret `CRON_SECRET` (32+ characters). Exempt from the Origin check (OQ-60, approved as recommended) because it authenticates by secret; a wrong or missing secret is 401 with one body for both, compared in constant time over SHA-256 digests. Without `CRON_SECRET` or `DATABASE_URL` it answers 500 and does nothing. It assumes no scheduler: any client that can send a POST with a header every 5 minutes works (an external cron service, a scheduled GitHub Actions workflow, a small worker). Vercel Hobby cron cannot run every 5 minutes, so none is configured and `vercel.json` is untouched.

Steps, in order: T1 application auto-close (7 days, C-05), the 72-hour terms expiry (from #106; the PRD lists no tick step for it, OQ-37), T13 offer extension, T13 offer expiry. Each step is one statement with `FOR UPDATE SKIP LOCKED` and a batch limit of 200, so it is safe to re-run and a step cannot use the whole 55-second budget. A failing step is reported by name and code and the rest still run; a step not started when the budget is spent is skipped until the next tick. The response is 200 with a per-step report.

**Defaults taken (not in the PRD):**
1. `reliability_events.subject_id` is polymorphic and the PRD does not say what a founder subject is. `no_response_7d` uses the startup owner's `users.id`, with `deal_id` null. Confirm or give a rule.
2. An offer's extension adds 30 days to the existing `listing_ends_at` (the PRD says `+= 30d`), not to now.
3. Only `live` offers are extended and only `live` or `filled` offers expire, as the offer machine says. A paused offer past its end stays paused.

**Not built (steps T2 to T12, T14 to T20):** each needs a feature that does not exist yet, and is added with that feature in B9. The notices ("E-20/E-21", the auto-close notice to the creator) need the outbox and emails, which are another lane.

**Needs another lane.** Ops: set `CRON_SECRET` and schedule the POST (also add `CRON_SECRET` to `.env.example`). Emails: the auto-close notice and E-20/E-21.

## 5 Dec 2026: B9 US-06 deliverables (Claude Code, Backend Engineer)

*Source: PR #109, branch `backend/deliverables`. State on 5 December 2026: Stacked only (base is `backend/tick`). Not on `main`.*

Seven endpoints under `/api/v1/deliverables/{id}/`: `draft`, `draft/approve`, `draft/changes`, `posts`, `approve`, `fix`, `resubmit`. Creator: draft, posts, resubmit. Founder: draft/approve, draft/changes, approve, fix. Each move goes through the deliverable machine and only while the deal is `active`; one SQL statement writes the status, the post and the audit row. The tick now also runs T5 (a posted deliverable with no founder action 3 days after its newest post becomes `approved`) and T6 (a requested fix not resubmitted in 3 days becomes `rejected`).

**SQL bug found by the real-Postgres test and fixed:** `INSERT ... ON CONFLICT ... DO UPDATE ... WHERE false` skips a duplicate row silently, so a repeat post URL would have written the status move and an audit row and reported success. The conflict clause is now present only for a resubmission.

**Defaults taken (not in the PRD):**
1. **Post hosts** per platform (youtube.com, youtu.be, tiktok.com, instagram.com, x.com, twitter.com and their `www`/short forms) and **draft hosts** (loom.com, drive.google.com, docs.google.com, youtube.com, youtu.be, tiktok.com). The PRD names the services but no host list.
2. **`other` platform posts are refused**: offers can list only the four social platforms, and the US-06 rule is that a platform the offer does not list is blocked.
3. **Reviewer notes** (changes, fix) are kept only in the audit row: no column holds them, so the creator's UI cannot read them. A column or table is a data-model change.
4. **Resubmit needs a post** (the corrected link; the same URL is allowed and moves its time forward, which restarts the 3-day review clock). There is no `resubmitted_at` column to restart it otherwise.
5. **3-day silence limits** have no C-number; they are `DELIVERABLE_REVIEW_SILENCE_DAYS` and `DELIVERABLE_FIX_SILENCE_DAYS`.
6. **`owner_verified` is always false** (no verified-account comparison exists yet).

**Not built here:** the deal moving `active` to `measuring` (`deliverables_finished`) and `settle_after`, which belong with the statement work (T8). Overdue flagging and lapse (T3, T4, `lapse_*` events), reminders (T2), and the founder-caused-delay due-date extension. Evidence and reported metrics (US-09) and extension requests (F-45) are the next PRs.

## 5 Dec 2026: B9 F-45 deadline extension requests (Claude Code, Backend Engineer)

*Source: PR #110, branch `backend/extension-requests`. State on 5 December 2026: Stacked only (base is `backend/deliverables`). Not on `main`.*

Three endpoints under `/api/v1/deliverables/{id}/extension`: `POST` (creator, body `{days}` 1 to 7), `POST .../accept` and `POST .../decline` (founder). One request per deliverable (the table's unique key). Accept adds the days asked for to `deliverables.due_at`; decline changes nothing. Nobody gets a reliability event. A new tick step `extension_auto_grant` (placed after the two deliverable silence steps) moves requests older than 48 hours (C-55) to `auto_granted` and adds `min(asked, 3)` days. Every change is one CTE (status move, due date, audit row), gated on the deal being active; the auto-grant locks rows with SKIP LOCKED. The PRD gives no routes for this; the three above are mine.

**Defaults taken (not in the PRD):**
1. "up to C-54 days before the due date" is read as: the request must be made while the due date is still in the future, and C-54 (7) caps how many days can be asked for (the table's check agrees: 1 to 7).
2. A request is allowed only while the work is not yet posted (`pending`, `draft_submitted`, `changes_requested`, `draft_approved`). After posting, an extension has nothing to extend.
3. A founder may still decide a pending request after the due date has passed; the days are added to the original due date. The auto-grant works the same way.
4. A declined or granted request cannot be asked again (one per deliverable, whatever became of it). Repeating the same decision is a 200 that changes nothing; the opposite decision is a 409.
5. The 3-day auto-grant cap has no C-number (it is in F-45's text): `EXTENSION_AUTO_GRANT_MAX_DAYS`.
6. Extension days are added to `due_at`, not counted from the day of the decision.

**Not built here:** the founder-caused-delay due-date extension (T4/T20 family), overdue flagging and lapse (T3/T4), and the reminder to the founder that a request is waiting. The notices need the outbox (emails lane). The creator and founder screens need an action each (frontend lane): there is no GET for the request yet; `409` bodies carry `extension_status`.

**Tests:** handler tests (fake repository) for the request, bounds, one-per-deliverable, past due, posted, inactive deal, roles, accept, double accept, decline, race; real-Postgres tests as `bp_app` for the SQL (one stored, simultaneous requests, gates, accept once, decline, deal not active, auto-grant with the 48-hour cutoff, 3-day cap, SYSTEM audit, limit, re-run). Tick service test checks the cutoff, cap and deal status passed to the step.

## 5 Dec 2026: E feature flags BOARD_ENABLED and APPLICATIONS_ENABLED (Claude Code, Backend Engineer)

*Source: PR #116, branch `backend/feature-flags`. State on 5 December 2026: PR open. Not on `main`.*

Founder decision 2: the public board and the application queue are hidden behind flags, default OFF. Nothing is deleted.

- `src/config/feature-flags.ts`: `readFeatureFlags`, `isFeatureEnabled`, `isPathEnabled`, `filterEnabledPaths`, `FLAGGED_PATHS`. Only the exact text `true` turns a flag on; any other value (unset, `1`, `TRUE`, a typo) leaves it off.
- API: `GET /api/v1/offers` (board list) is 404 while `BOARD_ENABLED` is off. `GET /api/v1/offers/{slug}` is 404 for anyone but the owner while it is off (the founder still reads their own offer, which invite-first needs). `POST /offers/{id}/applications`, `/applications/{id}/accept` and `/decline` are 404 while `APPLICATIONS_ENABLED` is off, before the session, database or body are touched. `POST /api/v1/offers` and `/publish` are never gated.
- The service default is "board on" when `boardEnabled` is not passed, so the existing tests build it unchanged; the runtime always passes the real flag.

**Needs another lane (Frontend):** call `notFound()` in `/offers` and `/offers/[slug]` when `!isFeatureEnabled("board")`, and in `/offers/[slug]/apply` when `!isFeatureEnabled("applications")`; build the nav with `filterEnabledPaths` (`src/components/shell/nav-config.ts` links to `/offers`) and any sitemap with the same function; the marketing page's `/offers` link and the Playwright/axe journeys that browse the board or apply need the flags set to `true` in their environment (QA, ops). Ops: add both variables to `.env.example` and the hosting settings (default off; unverified which host settings exist).

Alignment with ADR-036 (proposed): same default, same exact-`true` rule, 404 before the session and body, owner reads unchanged. Differences to settle: the ADR names the path list `FLAGGED_SURFACES`; this PR calls it `FLAGGED_PATHS` (paths only, no nav or email entries yet). `src/config/feature-flags.ts` is listed as Frontend's file in `docs/LANES.md` while the role brief gives `src/config/**` to Backend: edited here per the founder's instruction, move it if the founder prefers one owner. Not done here: the T1 guard (skip auto-close while `APPLICATIONS_ENABLED` is off) belongs on the tick (#108), which is not on `main` yet; the founder application queue `GET /offers/{id}/applications` does not exist yet, so nothing to gate.

## 5 Dec 2026: D YouTube-only post-live check (Claude Code, Backend Engineer)

*Source: PR #117, branch `backend/youtube-live-check`. State on 5 December 2026: Stacked only (base is `backend/extension-requests`). Not on `main`.*

Founder decision 3: only YouTube posts are verified automatically, through the official YouTube Data API v3 (`videos.list`, parts `status` and `snippet`). Every other platform stays creator-reported; the UI must say so.

- `src/server/youtube/`: `video-id.ts` (the 11-character id from watch, youtu.be, shorts, live, embed links on youtube hosts only), `client.ts` (fixed host `www.googleapis.com`, key in the `x-goog-api-key` header, 5 s timeout, `redirect: "error"`; **the creator's URL is never fetched**, only the id), `evaluate.ts` ("live" = exists, `uploadStatus` processed, `privacyStatus` public; disclosure markers looked for in the description only when the offer requires one), `live-check.ts` (the tick step), `repository.drizzle.ts`.
- New tick step `youtube_live_check`. Posts logged in the last 7 days (`LIVE_CHECK_MAX_AGE_DAYS`) on `posted` or `fix_requested` deliverables of active deals; not live yet, or API error: asked again after 6 hours (`LIVE_CHECK_RECHECK_HOURS`); live: never again. An HTTP error (quota, bad key) stops the run for this tick. It never changes a deliverable's status and never rejects a post.
- Without `YOUTUBE_API_KEY` the step does nothing and every post stays creator-reported. The key is read per request (`readYoutubeApiKey`).
- The result is recorded as an `audit_log` row (`deliverable.post_live_checked`, system actor, `after: {post_id, video_id, live, disclosure_found, reason}`) and the video id is kept in `deliverable_posts.platform_post_id`.

**Gap (needs founder approval, data model):** no column holds the verdict, so the founder's page cannot read it through the API yet. A `live_checked_at` and `live_status` on `deliverable_posts` (or reading the latest audit row through a new endpoint) is needed before the UI can show "Confirmed live on YouTube". Until then the check is recorded but not shown. **Unverified:** the quota cost and limits of the YouTube Data API for this key; the disclosure marker list (`DISCLOSURE_MARKERS`) is my default, the PRD names none; public-only (not unlisted) as "live" is my default.

**Needs another lane:** ops to set `YOUTUBE_API_KEY` (a restricted key, YouTube Data API only) and add it to `.env.example`; frontend copy: "Checked on YouTube" for YouTube posts, "Reported by the creator" for every other platform.

## frontend/paywall (B3)

*Source: PR #95, branch `frontend/paywall`. State on 5 December 2026: PR open. Not on `main`.*

- Added the standard $39 per 30-day public listing screen at `/founder/offers/[offerId]/publish`, the founding slot presentation component, five concrete listing inclusions, direct-pay trust copy, extension terms, and four PRD FAQs.
- No provider is named in the UI. The CTA gives a visible preview-not-connected response; it does not claim publication or payment succeeded.
- The route currently uses standard state only. Founding eligibility, real slot count, checkout, publish activation/webhook and receipt are server-owned and remain unconnected; no real cohort count was invented.
- Needs another lane: Backend server-selected eligibility, atomic slot claim, checkout session, publish/webhook state and email receipt; QA coverage (tests/ is outside this lane).

## frontend/pwa (B4)

*Source: PR #96, branch `frontend/pwa`. State on 5 December 2026: PR open. Not on `main`.*

- Added the installable manifest, icons, service worker, offline fallback and update notice. Static assets are cached; API, authentication, try, checkout and token routes bypass the cache.
- No `next.config.ts` changes. Offline behavior is opt-in for private data and does not queue consequential actions.
- Needs another lane: QA for install, cache-bypass and offline behavior on supported browsers/devices; architecture/QA for production service-worker and cache review.

## PR #96 verification refresh — 5 Dec 2026

*Source: PR #96, branch `frontend/pwa`. State on 5 December 2026: PR open. Not on `main`.*

- Merged current `origin/main`; the only merge conflict was the add/add handover file, which now keeps both histories.
- Direct ESLint passed; direct TypeScript passed; full Vitest passed (101 files, 4,775 passed, 16 expected failures, 55 todo).
- Fixed the lint issue by using `Link` on the offline page. Fixed the remaining guard failures by moving PWA theme metadata colors out of the app layout into named config values and removing product-name text from service-worker cache namespaces.
- No service-worker route or `next.config.ts` change was added.

## frontend/wire-api (B6)

*Source: PR #98, branch `frontend/wire-api`. State on 5 December 2026: PR open. Not on `main`.*

- Creator browse list and offer detail fetch `/api/v1/offers` and `/api/v1/offers/{slug}` and map the current API response to the display model.
- Other surfaces remain sample/local. Founder and creator deal lists, checkout, applications, auth, startup profile, and mutations are not wired here.
- Needs another lane: Backend for startup/apply/mutation contracts; QA for API error and loading states. Full sample-data screen inventory remains in the PR report.
- After merging current main, removed duplicate copy keys, made absent offer timing explicit, added offer metadata fallback, and made API loading/error/missing states include page headings. Updated server render tests to assert API loading states instead of stale mock data.
- Checks after merge: direct ESLint passed; direct TypeScript passed; full Vitest 102 files, 4782 passed, 16 expected failures, 55 todo. `pnpm lint` stopped during install with `ERR_PNPM_IGNORED_BUILDS` for esbuild; direct lint was green. `pnpm typecheck` and `pnpm test` not rerun after merge due to the same install blocker. No build run.

## frontend/creator-profile (B7.1)

*Source: PR #99, branch `frontend/creator-profile`. State on 5 December 2026: PR open. Not on `main`.*

- Added the creator quick profile editor at `/creator/profile` with main platform, handle, and up to three content formats; profile edits validate required values.
- Added noindex public Proof Record route `/c/[handle]` with confirmed-receipt counts, verified signup count, earned level thresholds, and average cost per signup only at three or more receipts.
- Sample profile data is visibly labelled as illustrative in the preview. It is not a real creator record and is not indexed.
- No profile read/write or receipt-list API exists on main; save is explicitly a preview and does not claim to persist to the account.
- Needs another lane: Backend profile CRUD/public opt-in and receipt aggregates; QA coverage (tests/ outside this lane).

## frontend/results-page (B7.2)

*Source: PR #100, branch `frontend/results-page`. State on 5 December 2026: PR open. Not on `main`.*

- Replaced the founder results first-run screen with a six-level campaign view: Content, Engagement, Traffic, Acquisition, Commercial and Repeatability.
- Shows source labels and lower-bound marker, rates only when both adjacent steps have at least 50 events, sample leak finding, creator/angle comparison (cost per outcome only at 3+ customers), winner selection with rights reminder, copy-link action and 500-character founder notes.
- All metrics and creators are explicitly labelled as illustrative sample data; winner and notes are local UI state only.
- Needs another lane: Backend results aggregates, source freshness/provenance, persistent winner/notes and authorization; QA verifies 50-event rate thresholds and cost privacy; rebook route is in the subsequent B7 task.

## frontend/payment-handshake (B7.3)

*Source: PR #101, branch `frontend/payment-handshake`. State on 5 December 2026: PR open. Not on `main`.*

- Added founder and creator payment-handshake routes with sample state selection for statement issued, paid marked, partial amount, completed, completed unacknowledged and disputed.
- Founder enters method, reference and amount in USD; amount is converted to integer cents. Creator sees an exact amount mismatch and can acknowledge or choose a dispute reason within the stated seven-day window.
- Copy distinguishes “marked as paid” from creator-confirmed receipt. Completed states link to the receipt screen. Disputed states link to the ADR-010/027 resolution UI.
- Transitions are local sample state only; no email, deadline enforcement, database state or cross-party synchronization occurs in this Frontend PR.
- Needs another lane: Backend payment confirmation/state APIs, email, due-date/window enforcement, audit rows and signed receipt; QA interaction and timing tests (tests/ outside this lane).

## frontend/receipts (B7.4)

*Source: PR #102, branch `frontend/receipts`. State on 5 December 2026: PR open. Not on `main`.*

- Added creator/founder private receipt routes and public `/r/[id]` route. The public route hides the receipt unless the sample publication state is selected and is always noindex.
- Receipt card contains parties, dates, approved deliverables, views/clicks/signups/customers/revenue, source labels, payment timeliness, amount visibility, confirmation, short hash and the limitation copy.
- Creator public toggle and founder spend toggle default off; image hide-amount setting defaults off in private creator view and on for public sharing. Share tools include copy link, SVG image download, X and LinkedIn links. Feedback is yes/no only; public count appears only on the public receipt sample.
- All values are sample/local UI state; there is no API, signed hash, persistence, public consent enforcement or founder/creator synchronization.
- Needs another lane: Backend receipt reads, signing, privacy permissions, aggregates and persisted feedback; QA image/privacy/share tests (tests/ outside this lane). Rebook page is in the next B7 task.

## frontend/rebook (B7.5)

*Source: PR #103, branch `frontend/rebook`. State on 5 December 2026: PR open. Not on `main`.*

- Requirement: F-20 / US-14 rebook, FES-001 §17.9. Added founder route `/founder/deals/[dealId]/rebook` and creator invitation route `/creator/invitations/[inviteId]`.
- Founder sample starts from a prior deal, shows a pre-assigned creator, prior terms and a carried sample learning note, and lets the founder edit deliverable count, date and integer-cent pay before inviting. It states the invitation is private and free.
- Creator sample sees the fresh terms and can accept or decline; decline copy states no reliability event is logged. The sample screens do not exchange private terms through browser storage. Founder and creator decisions are in-memory demonstrations only; they are not durable deal state or delivery.
- OQ-46 remains open and is explicitly marked as blocking in the PR: it does not define which offer is cloned or how rebooks interact with offer slots. The backend must resolve this before durable deal creation. The sample UI does not assume a data-model answer.
- Needs another lane: Backend for completed-deal eligibility, removed/disputed creator guards, term cloning and draft creation, private invitation delivery, audited accept/decline transitions, cancellation reason, and durable note/invitation persistence. QA for transition, authorization and reliability-event tests.

## frontend/creator-kit (B7.6)

*Source: PR #104, branch `frontend/creator-kit`. State on 5 December 2026: PR open. Not on `main`.*

- Requirement: F-26 / US-07 Creator Kit, PRD §7.6.1 and US-07 Creator Kit scenario; FES-001 §12.1 workspace tabs and §17.3.
- Added a reachable sample creator kit from the creator deals dashboard. The kit renders the nine required blocks, each with a copy control, and formats brief and template blocks deterministically from the existing Pocketbook CLI mock offer.
- No selected founder angle, Proof Vault links, promo code or CTA exists in this fixture, so those blocks say that the values are absent. The sample link is labelled as a placeholder. The page says the kit is sample data and includes the guardrail: “Use your own voice. This is a guardrail, not a script.”
- Needs another lane: Backend for authenticated deal kit API, deterministic generation from accepted terms, link/code, source-version updates and Kit updated state. Creator workspace tab navigation is not wired to real deal data. QA for copy-action behavior, access control and kit determinism; Designer for UI review.

## frontend/alert-preferences (B7.7)

*Source: PR #105, branch `frontend/alert-preferences`. State on 5 December 2026: PR open. Not on `main`.*

- Requirements: US-03 alerts signup / F-07; US-15 edge case allowing founders to unsubscribe from results emails while transactional statement and payment emails continue; FES-001 §17.12.
- Founder `/founder/settings` presents the Day 7/14 results-email toggle separately from always-on deal/account email categories. Creator `/creator/settings/alerts` is linked from `/creator/profile`, uses unchecked-by-default consent and an email field, and explains the double-opt-in requirement.
- Both screens are frontend samples only. They do not call the alert subscription API, save settings, send confirmation mail or persist email addresses. The UI reports that no service action occurred.
- Needs another lane: Backend for account preference storage and update API, creator double-opt-in subscription/confirm/unsubscribe wiring, and durable email preference enforcement in the outbox. QA for consent state, no enumeration, double opt-in, unsubscribe, and preserving transactional email after results opt-out.

## A7 — PR #64 email templates

*Source: PR #64, branch `gpt/emails`. State on 5 December 2026: PR open. Not on `main`.*

- E-01 through E-29 have a typed rendering path with a plain-text and escaped HTML version. The shared renderer validates HTTPS action URLs, subject length below 90 characters and the no-exclamation rule.
- E-22 now requires at least one paid offer, renders each offer with its own safe link in HTML and plain text, and requires an unsubscribe URL.
- E-25 requires a nonempty contact reason, states why the recipient was contacted, and requires a direct “Don’t contact me” opt-out URL.
- Checks: focused Vitest passed (1 file, 33 tests). Direct ESLint passed. Direct TypeScript reports 7 existing Backend nullability errors in applications code. Full Vitest: 83 files passed; the pre-existing apply focus test in `src/components/flows/apply/apply-flow.render.test.tsx` failed (`document.activeElement?.id` was empty instead of `apply-heading`); 4,064 passed, 16 expected-fail, 55 todo. `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. No build run.
- Needs another lane: mail sender/outbox and delivery idempotency; backend unsubscribe/one-click opt-out endpoint and stored consent; callers must supply the reason for E-25 and an offer list for E-22.

## A8 — PR #65 hosting options

*Source: PR #65, branch `gpt/deploy-guide`. State on 5 December 2026: PR open. Not on `main`.*

- Rewrote `docs/ops/hosting-options.md` as a candidate comparison for Render, Railway and Cloudflare Workers plus external PostgreSQL. Recorded Vercel Hobby as rejected because its commercial-use and daily-Cron restrictions do not meet the product needs; Vercel Pro is not recommended.
- Added the five-minute authenticated tick requirements, a 302 p95 <150 ms acceptance test, same-region database guidance, and a staged measurement plan from US and EU locations.
- Attempted to read six official vendor pricing pages on 5 December 2026. The outbound proxy returned HTTP 403 for each request. Current prices and exact plan limits are explicitly marked unverified; no price was guessed.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped in wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Architect owns ADR-033, which still proposes Vercel Pro and contains unverified search-summary prices; update it under the architect lane if this ops research replaces that proposal. Founder still needs to select a platform after current quotes and measured latency exist.

## A9 — PR #66 k6 check

*Source: PR #66, branch `gpt/k6`. State on 5 December 2026: PR open. Not on `main`.*

- Inspected `ops/k6/try-redirect.js`; it checks redirect status, absence of `Set-Cookie`, failed request rate and the 150 ms p95 threshold.
- Could not run k6 locally: `k6`, `psql` and `pg_isready` are unavailable, and `docker ps` showed no running containers. The `/try` route on main uses PostgreSQL and tracking configuration, so a local server without those inputs returns 503 rather than measuring the redirect. No latency numbers were produced.
- Added `ops/k6/README.md` with the observed blockers and the staging procedure. The staging origin, database and tracking fixture still need to be provided.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed after naming the k6 default function; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Backend/QA to provide a staging route and fixture; ops/CI to install k6 and wire scheduled or manual reporting.

## A9 — PR #67 ops runbooks

*Source: PR #67, branch `gpt/ops-runbooks`. State on 5 December 2026: PR open. Not on `main`.*

- Added explicit owner/action/verification steps to support and dispute handling, including specific cases for payment, settlement, evidence, receipts, refunds and fraud.
- Added exact repo/CI/k6 commands and evidence checks to the launch checklist. Marked the health endpoint, tick/scheduler and operator actions as blocked because the routes/services are absent on `origin/main`; instructs operators not to substitute SQL mutations.
- Confirmed `src/app/api` on main has offer/application/startup routes only; there is no `/ops`, health, webhook, tick, receipt or report route. `/docs/runbooks` already describes seven missing PRD §10.16 incident runbooks as not implemented; these require Backend/Architect/Content work when the underlying services and host are selected.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No production actions or database writes performed; no build run.
- Needs another lane: Backend/Architect to implement and expose the ops actions, tick, webhooks, outbox, health/monitoring and audit verification paths; Founder to select the support inbox and host; Architect/Content to complete the seven provider-specific PRD §10.16 runbooks after hosting is selected.

## A9 — PR #68 dependency audit and licences

*Source: PR #68, branch `gpt/dependency-audit`. State on 5 December 2026: PR open. Not on `main`.*

- `pnpm audit --prod` output: `No known vulnerabilities found` (confirms QA's production-only report).
- Full `pnpm audit` reports 1 moderate development dependency advisory: GHSA-67mh-4wv8-2f99 affects `esbuild <=0.24.2`; the path is `drizzle-kit@0.31.11 > @esbuild-kit/esm-loader@2.6.5 > @esbuild-kit/core-utils@3.3.2 > esbuild@0.18.20`. `pnpm why esbuild` found 0.25.12 and 0.28.2 as well; the 0.18.20 instance is the affected one. Backend owns the update.
- `pnpm licenses list --json`: 484 package/version rows, 483 unique names, 14 license identifiers. `--prod`: 121 rows and 9 identifiers. Production review items: LGPL-3.0-or-later (`@img/sharp-libvips-linux-x64`), CC-BY-4.0 (`caniuse-lite`), Unlicense (`fast-sha256`). Full counts are in `docs/ops/dependency-audit.md`.
- The runtime pnpm is 11.25.0 while the repo declares 10.34.9; repeat in a pinned CI environment before release.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint, direct TypeScript and direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Backend to update the affected dev dependency and regenerate the lockfile; legal/operations to review production LGPL, CC-BY and Unlicense notices/obligations.

## A9 — PR #69 threat model

*Source: PR #69, branch `gpt/threat-model`. State on 5 December 2026: PR open. Not on `main`.*

- Replaced the five-row draft with a boundary-by-boundary test map for every PRD §10.8 tracking/pixel control and §10.10 auth/roles/tenant-isolation control.
- Each row names the required guard, existing test file when present, and implementation/test gaps. It distinguishes unit/in-memory coverage from real Postgres and deployed-system proof.
- Confirmed main lacks the event-ingest route, `p.js`, pixel key rotation, RLS policies, `*.db.test.ts` isolation tests, deal/deliverable/receipt routes and `/ops`. Existing offer/application/startup authorization tests are mainly in-memory.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Backend to implement missing controls/routes/RLS; QA to add real-Postgres and route-by-route tests; founder/architect to complete provider/operator setup. OQ-60 and OQ-62 are approved; OQ-61 remains open.

## A9 — PR #70 development seed

*Source: PR #70, branch `gpt/seed`. State on 5 December 2026: PR open. Not on `main`.*

- Compared every seed INSERT column against `src/db/schema/identity.ts` and `src/db/schema/offers.ts`; all listed columns exist. Checked the draft default, required enum values, foreign keys and demo constraints.
- Seed remains **UNVERIFIED**: the local environment has no PostgreSQL container/client. PR #70's GitHub `db` job passed, but `.github/workflows/ci.yml` runs `pnpm test` only and does not execute `scripts/seed.ts`.
- Added `docs/ops/seed-validation.md` with the column map, safe run criteria and exact verification still required (row counts, foreign keys, draft status, idempotent second run).
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint and TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: CI/Backend to add the seed execution to the PostgreSQL 16 service job; #63 separately adds `SEED_CONFIRM_DATABASE_URL` to `.env.example` and is still open.

## QA round follow-ups

*Source: PR #84, branch `qa/state-machine-followup`. State on 5 December 2026: PR open. Not on `main`.*

- A1: Removed SM-DEF-01's `it.fails` pin and defect annotation on the `backend/dedupe-canonical` stack; replaced the harness sanity probe with an unrelated unreachable transition. PR #84 is stacked on #73. `git diff --check` passed. Vitest, lint, typecheck and full test suite were not run because dependencies are unavailable in this environment (`pnpm` cannot create `/home/agent/.local/share/pnpm`).
- A2: Task 1 (`qa/vitest-jsx`) was resolved by merged PR #50 (Vitest projects); closed.
- A3/A5: Updated the PR #60 security review to map F-01 through F-07 to replacement PRs #61, #62, #81, #58, #78 and #59. The replacements are open; original-pin runs were not performed in this pass, so none is newly marked independently verified. PR #25's old no-file security review is no longer needed as a standalone review; the founder owns closing it.
- A4: Updated PR #74 with the exact request `@axe-core/playwright@^4.10.2`, rationale, and explicit not-run status for browser specs. The structural audit and Playwright specs already exist on that branch.
- A7: PR #86 adds R10/R19 settlement tests, replaces the resolved GAP-07/GAP-11 TODOs, and keeps OQ-63 as `it.fails`.
- B1: Reviewed Backend PR #85 and added the missing cross-tenant DB test as an expected failure in stacked PR #89 (OQ-49 still open).
- B3: PR #87 adds URL canonicalization cases for private numeric/IP aliases and DNS aliases, with the unresolved SSRF cases pinned as expected failures.

## 5 December — Designer / Content: pricing and invite-first

*Source: PR #119, branch `designer/pricing-and-invite`. State on 5 December 2026: PR open. Not on `main`.*

Added `docs/design/pricing-and-invite.md`: founder decisions 1–6, pricing and checkout, mobile creator invite, founder send, state matrix, final editorial copy, pilot outreach and accessibility acceptance. No runtime changes. ADR-034 mechanics proposed; seller/refund/entitlement and checkout approval remain open. Local checks unavailable through connector; CI pending. Frontend, Backend, Architect, QA and counsel handoffs are in §9. No email sent.

## QA: 5 Dec 2026 founder-decision queue (A to F)

*Source: PR #122, branch `qa/design-review`. State on 5 December 2026: PR open. Not on `main`.*

What changed: tests and reports only; no app code. Details and evidence are in each PR.

- **A, idempotency dependency for #91/#92.** Already fixed by Backend's recovery PRs #111 and #115. Their trees are byte-identical (tree `f54fd9d`), so one is redundant and should be closed. I verified the fix on that tree (lint 0, typecheck 0, full suite with Postgres) and did not open a duplicate PR.
- **B, #84/#86/#87.** #84 already targets `main`. All three are 0 commits behind `main`, so merging `main` is a no-op; CI on each head SHA is green (checks, db, secret-scan).
- **C, migrations on real Postgres 16.15, on the `backend/canon-version` tree (`main` stops at `0005`).** `0000` to `0007` applied in order with `ON_ERROR_STOP`, 0 errors, 37 public tables, `idempotency_keys` and `canon_version` present. DB suites: 6 files, 81 passed, 1 expected fail.
- **Flake found and fixed (#120).** `tuple concurrently updated` on `ALTER ROLE bp_app`: the harness took its "cluster-wide" lock inside each test's own database, and advisory locks are per database. Failed 2 of 7 full runs before; 15 of 15 pass after.
- **E (#121).** Flag tests (both states, route manifest), YouTube-only provenance, invite and pass acceptance matrix (todos only: no invite or pass code exists).
- **F (this PR).** `tests/a11y/reports/pricing-invite-design-review.md` and `tests/a11y/pricing-invite-contrast.test.ts`.

Defects found (all pinned as expected failures, none fixed by QA): board, apply, nav "Browse" and marketing "Browse offers" ignore the flags; `EvidencePanel` prints "Verified by YouTube" for any platform in state `api_verified`; dark-theme `field-edge` on `brand-tint` is 2.89:1; the copy gate's substring match rejects "refunded"; the paywall in #95 contradicts founder decision 4.

Not done, and why:

- k6: no `k6` binary in this environment, so nothing was measured (release gate H-02 stays open).
- Conversion forgery, signature and replay tests (S-02, S-03): there is no event-ingest route on `main`, so there is nothing to test.
- Rendered accessibility review of the three new screens: they do not exist yet.
- `pnpm build`, Playwright, axe, Lighthouse: not run.
- The "earlier prompt" queue list was not available to this session; D was worked from the names in the release gate (`docs/architecture/release-gate.md`, PR #118).

Decisions needed from the founder: which of #111 and #115 to close; whether "Verified by YouTube" may label view counts or only liveness; the Designer/ADR conflicts S1 to S5 in the design review.

Next steps: Backend implements the invite and pass code against the todos in `tests/entitlements/`; Frontend adds page and nav flag guards and the `EvidencePanel` platform check, then QA flips the `it.fails` pins; Frontend reworks #95; QA reviews the built screens against the spec.

## backend/invite-first (F, ADR-038 proposed)

**What.** Invite-first deals (founder decision 1, 5 Dec): a founder invites an address to a live offer, the creator opens the link, signs in as that address and accepts. Only the accept makes a deal, in `awaiting_confirmation` (R22: the creator still confirms the frozen terms). An unaccepted invite never creates a deal and becomes `expired` on the tick.

**Locked rules built.** 128-bit single-use token (16 random bytes, base64url, 22 chars) stored as SHA-256 only; expiry 14 days; at most 10 pending invites per offer (SQL gate in the insert, plus a rank-based clean-up so concurrent creates cannot exceed it); invite emails go through `notifications_outbox` (template `invite.send`, key `invite:<id>:send:<n>`); audit rows for create, resend, revoke, decline, stop, accept and expire.

**Files.** `drizzle/0009_invite_first.sql`, `src/db/schema/invites.ts`, `src/server/invites/*` (token, repository, service, handlers, runtime), `src/server/domain/invite-input.ts`, `src/app/api/v1/offers/[offerRef]/invites/**`, `src/app/api/v1/invites/[token]/**`, tick step `invite_expiry`, constants `INVITE_*`, env `INVITE_HASH_SECRET`, `docs/LANES.md` (Backend owns `src/config/**`).

**Defaults I chose (not founder-set, OQ-68):** max 3 sends per invite, 60 minute resend cooldown, 20 invites per founder per day, 3 invites per address per day, 30 token lookups per IP per minute. Constants in `src/config/constants.ts`.

**Not done / skipped.** Nullable `deals.creator_id` was not added: acceptance creates the deal, so no deal ever exists without a creator. Entitlement checks on invite and accept arrive with the passes PR. No UI (Frontend).

**Risk.** The raw token is in the outbox payload until Emails sends the message. Emails should blank `payload.token` after a successful send. Needs another lane: Emails (`invite.send` template, blank token after send), Ops (`INVITE_HASH_SECRET` >= 32 chars in `.env.example` and the hosts), Frontend (invite landing page, founder invite panel), QA (token replay and cap tests exist for the service; E2E not written).

**Verified.** lint clean, typecheck clean, full test run with a local Postgres: 122 files, 5209 passed, 5 expected fail, 55 todo.

## backend/passes (G, ADR-035 approved)

**What.** Campaign Pass ($49, one launch, up to 5 deals) and Founding Annual Pass ($199, first 20 founders, unlimited active deals for 12 months), bought through the payment provider's **sandbox** (hand-written HMAC webhook check, no SDK, no new dependency). Publishing now needs an entitlement; a new invite or an accepted application needs one at the moment the deal is created (never retroactively against the creator, so invite *accept* is deliberately not re-checked).

**Files.** `drizzle/0010_passes.sql`, `src/db/schema/passes.ts`, `src/server/passes/*` (pricing, signature, events, checkout-client, repository, service, handlers, runtime, quota), routes `/api/v1/passes`, `/api/v1/passes/{id}`, `/api/v1/passes/seats`, `/api/webhooks/polar`, tick step `pass_reconcile`, constants `CAMPAIGN_PASS_*`, `FOUNDING_ANNUAL_*`, `PASS_*`, env `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_CAMPAIGN_ID`, `POLAR_PRODUCT_FOUNDING_ID`, `POLAR_WEBHOOK_SECRET`.

**Decisions I took (flag if wrong).**
- The offer state machine is unchanged: the founder buys a pass first (`POST /passes`), then publishes (`draft -> live` directly). `pending_payment` is not used for passes. `PublishedOffer.founding_partner_number` is now nullable.
- A seat is held 30 minutes (`PASS_SEAT_HOLD_MINUTES`, ADR proposal). Ended passes keep their seat number (first 20 founders stay the first 20); refunded and failed passes give it back. Seat safety comes from the unique seat number plus retry, not an advisory lock (a lock inside one statement cannot see rows committed after its snapshot).
- A payment for a pass whose seat is gone, a wrong amount, or a second order on an active pass is **not granted** and is written to `audit_log` (`pass.refund_due`, `pass.amount_mismatch`, `pass.duplicate_payment`). **The automatic refund the ADR describes is not built**: it moves money through the provider and needs your approval.
- Refund webhook: pass becomes `refunded` (sticky; an older paid event cannot revive it), seat freed, the bound offer (Campaign) or the founder's live offers with no other active pass (Annual) are paused through the offer machine's `webhook` pause. Existing deals continue.
- Deal quota restoration: `src/server/passes/quota.ts` restores nothing (documented stub).
- Legacy founding-listing publish path stays in `OfferService` for builds that inject no `passes` dependency (only old tests). The runtime always injects it. Remove with QA's agreement.
- The webhook's field names (`order.paid`, `order.refunded`, `subtotal_amount`, `checkout_id`, `metadata.pass_id`) and the Standard Webhooks signature scheme are **unverified** against a live sandbox delivery.

**Not done.** 30 and 7 day renewal notices (need the Emails lane and outbox templates), automatic refunds, return page route (success URL is `/passes/{id}/return`, OQ-24 open), any UI. Founder action: create the two products in the provider sandbox.

**Needs another lane.** Ops: the four env vars above in `.env.example` and the hosts, plus `INVITE_HASH_SECRET`, `RATE_LIMIT_SECRET`. Frontend: paywall rework (402 `details.options`, seat counter, `/passes/{id}/return`). Emails: renewal notices. QA: tests that import the legacy founding path.

**Verified.** lint clean; typecheck clean; full `pnpm test` with local Postgres: 126 files, 5267 passed, 5 expected fail, 55 todo. New: 21-founder seat race (20 win), webhook idempotency, replay, out-of-order refund/paid, late payment after hold, concurrent publish with one Campaign Pass, config invariants, HMAC checked against an independent openssl value.

## backend/flags-guard (T1 guard, /api/flags, route audit, B9 list)

- Merged the feature-flag code of the closed #116 (`BOARD_ENABLED`, `APPLICATIONS_ENABLED`, default off, only exact `true`) into a new branch; resolved conflicts by keeping both sides. Board list and application routes answer 404 while their flag is off (unchanged from #116). **T1 guard:** tick step `application_auto_close` returns 0 and closes nothing while `APPLICATIONS_ENABLED` is off.
- `GET /api/flags` (no session, no-store): `{board, applications}` booleans computed from the server environment.
- Route audit (OQ-56, OQ-60): every mutating route file is now listed with its protection in `src/server/http/mutating-routes.test.ts`, which fails when a new mutating route is unclassified. Gaps found and fixed: `POST /api/v1/offers` and `POST /api/v1/applications/{id}/decline` ignored `Idempotency-Key`; they now honour it when sent (not required: OQ-56 requires it only on publish and payment-adjacent POSTs). No route lacked an Origin check. Cron tick (secret, OQ-60) and the payment webhook (signature) are exempt by design; Auth.js uses its own CSRF token.
- Audit log entries (task 8): invite create/resend/revoke/decline/stop/accept/expire and pass create/grant/refunded/expire/hold_expired/checkout_expired, plus problem rows (`refund_due`, `amount_mismatch`, `duplicate_payment`), are written in the same statement as the change.
- `docs/B9_MONEY_DECISIONS.md`: the decisions I need before building statements, payment handshake, disputes, receipts and event ingest. Stopped on those items only.

## frontend/flags-evidence (flag gating, evidence labels, dark selected ring)

- Base: `backend/flags-guard` (#126), because the flag helper and live-check data are not on `main` yet.
- Flags: `/offers`, `/offers/[slug]` and `/offers/[slug]/apply` call `notFound()` while their flag is off; "Browse" (creator nav) and "Browse offers" (marketing) are dropped when `BOARD_ENABLED` is off; `/sitemap.xml` lists only enabled paths. Pages that read flags are `force-dynamic`.
- Evidence: "Live on YouTube, checked {date}" only for a YouTube post with a live verdict; every other post says "Reported by creator"; the live state shows no view count. "Verified by YouTube" is gone from the copy. The label is its own markup, not `StatusBadge`, because the chip rule caps labels at three words.
- Dark selected cards (`ChoiceCards`, report sheet): 2px `ring-brand` added; brand on surface/paper/sunken is at least 3:1 (tested). The old border-only cue was brand vs field-edge, 2.14:1.
- Not done: other `/offers` links (wrapper view, filter bar and chip, sign-in-unavailable, apply-sent, apply-closed, creator empty states, not-found, manifest shortcut, "Browse offers" in copy files) are still not gated. Tasks 5-7 wait on Designer #119 (still open). Task 8 (founder deal screens show verdict and date), 9 and 10 not started.
- Ran: `pnpm typecheck` 0 errors, `pnpm lint` clean, `pnpm vitest run` 121 files / 5161 passed (DB tests need DATABASE_URL, not run here).

## backend/invite-first: founder rulings of 7 Dec

- Invite token is 256 bits (43 base64url characters) and valid 7 days (`INVITE_TOKEN_BYTES`, `INVITE_TTL_DAYS`). The ADR number for invite-first is 038 (034 is wrapper links); comments and this log now say ADR-038.
- The raw token is never in the outbox. The payload carries `token_sealed` (AES-256-GCM, key from HKDF-SHA256 over `INVITE_HASH_SECRET`; `sealInviteToken` / `openSealedInviteToken` in `src/server/invites/token.ts`). The email lane opens it, sends, then calls `blankOutboxPayload(idempotencyKey)`. Revoke and expiry blank the payloads of that invite's sends in the same statement.
- Needs another lane: Email (open + blank after send); QA (token and expiry numbers, outbox pin).

## backend/passes: founder rulings of 6-7 Dec (ADR-039)

- Founding Annual Pass: `FOUNDING_ANNUAL_MAX_DEALS = 30` (founder ruling 7 Dec; ADR-039 still says 20, the Architect needs to update it). `deal_limit` is stored on the pass row at purchase (migration 0010 edited in place, it was not merged). `checkDeal` now refuses the 31st deal with 402 `pass_deals_used` and the options: the count is the startup's deals created inside the pass window, minus `cancelled`, `expired_unconfirmed` and `lapsed`, plus its pending invites (`countAnnualDeals`). The limit is read from the pass row, so a config change does not alter a pass already sold; DB tests cover both directions. A race between two simultaneous invites can overshoot by the number of racers (no row lock on the count); say if you want a lock.
- `signature.test.ts`: the secret and the HMAC vector are joined from parts at run time; no gitleaks allowlist entry. Not verified with gitleaks itself (not installed here).
- Merged `backend/invite-first` into this branch (HANDOVER and schema test conflicts resolved by keeping both sides).

## frontend/flags-evidence follow-up: remaining dead-end board links

- Stacked on #130 (base `frontend/flags-evidence`). With `BOARD_ENABLED` off, these no longer link to `/offers`: the public 404 page, the sign-in unavailable screen, the link page "unknown" notice, the apply "sent" and "closed" screens, and the installed-app "Browse offers" shortcut. Sign-in with no `returnTo` lands a creator on `/creator/deals` instead of `/offers`.
- The flag is read on the server through `isFeatureEnabled`; client components receive a `boardOpen` prop. No new copy: the links are omitted, not reworded. With the board off, the apply "closed" screen shows the existing "no open offers" line.
- Verified locally: `pnpm typecheck`, `pnpm lint`, `pnpm vitest run` (122 files, 5169 passed, 4 expected fail, 55 todo). Not run: Playwright, axe in a browser, DB tests, `pnpm build`.
- Not done: pricing page, founder invite flow and creator accept screen (wait for Designer #119 fixes); founder deal live-check verdict screen; state coverage and axe/keyboard tests for those; `docs/components.md` entries (no new components in this slice).
- Note: #95 is the listing paywall PR, not an issue, so the dark-ring change cannot "close" it. Founder to confirm the intended number.

## frontend: founder verdict screens, /pricing, invite screens (tasks 5-10)

- **Task 8.** Founder deliverable page `/founder/deals/[dealId]/deliverables/[n]` and the review page now list each post with a verdict. YouTube post with a check: "Live on YouTube, checked {date}" (verified tint, icon), "Not live on YouTube, checked {date}" (alert tint, icon), or "We couldn't check this post on YouTube." (neutral); no check yet: "YouTube check pending". Every other platform, even with a verdict attached: "Reported by creator" plus the creator-reported sentence. No view count is claimed. Rule is `postVerdict()` in `post-verdict.ts`. The review page had two h1s; the page header was removed so there is one.
- **Task 5.** `/pricing` is live and closed: prices, seat total, months and deal limits come from `src/config/constants.ts` through `passOptions()`; no seat count is shown (none was read from the server). It shows the pilot notice and no buy button, because no approved seller line or refund terms exist (D-29). The open states (ready, annual sold out) exist and are tested but are reachable only with a checkout policy, which no page supplies yet. No timers, no preselected pass, no "unlimited" (the annual pass says "up to 10 active deals per offer").
- **Tasks 6, 7.** Founder send-invite and creator accept screens exist as components plus non-production preview routes on a typed sample. There is **no real `/invite/[token]` or founder invite route**: nothing real may be shown from sample data on a private link, and the Backend contract has gaps (below). Decline and cancel use an inline confirm with focus handling, not a modal.
- **Task 9.** Tests: pricing 40, accept 42, founder invite 27, plus pure-logic tests (jsdom, structural audit from `e2e/helpers/audit-document.ts`, keyboard/focus checks with Testing Library). Added all new screens to `e2e/helpers/sample-pages.ts`. **axe was not run**: `@axe-core/playwright` is not a dependency (only Backend edits `package.json`).
- **Needs another lane.** Backend: (1) `TokenView` lacks founder name, deliverables, due dates, usage rights, payment days and deliverable type; the accept screen needs them from the frozen snapshot. (2) `InviteView` returns no private link, delivery state or accepted deal id; the screen shows "Copy link", "Sent" and "View deal" only when supplied. (3) Real routes `/invite/[token]` and the founder invite route need a client for `GET/POST /api/v1/invites/*` and `/api/v1/offers/{id}/invites*`. (4) `POST /api/v1/passes` is documented in `PricingView` types but not called. Backend/package.json: add `@axe-core/playwright`. QA: wire the new sample pages into CI and flip any pins.
- **Verified here.** `pnpm typecheck`, `pnpm lint`, `pnpm vitest run` (see PR for counts). A one-off Chromium run against `pnpm dev` of the repo's structural audit and 44 px target check over 32 pages at 390 and 1280 px: no findings (the script was checked to fail on a deliberately bad button). Not run: axe, VoiceOver, NVDA, Lighthouse, the full Playwright suite (its pinned browser is not installed here).

## backend/invite-first: founder rulings of 7 Dec

- Invite token is 256 bits (43 base64url characters) and valid 7 days (`INVITE_TOKEN_BYTES`, `INVITE_TTL_DAYS`). The ADR number for invite-first is 038 (034 is wrapper links); comments and this log now say ADR-038.
- The raw token is never in the outbox. The payload carries `token_sealed` (AES-256-GCM, key from HKDF-SHA256 over `INVITE_HASH_SECRET`; `sealInviteToken` / `openSealedInviteToken` in `src/server/invites/token.ts`). The email lane opens it, sends, then calls `blankOutboxPayload(idempotencyKey)`. Revoke and expiry blank the payloads of that invite's sends in the same statement.
- Needs another lane: Email (open + blank after send); QA (token and expiry numbers, outbox pin).

## backend/passes: founder rulings of 6-7 Dec (ADR-039)

- Founding Annual Pass: `FOUNDING_ANNUAL_MAX_DEALS = 20` in `src/config/constants.ts`; `deal_limit` is stored on the pass row at purchase (migration 0010 edited in place, it is not merged; check constraint now requires `deal_limit` for both kinds). Not done: refusing the 21st deal on an annual pass (`checkDeal` still lets an active annual pass through); that needs a count of deals per pass and a test, and OQ-80/OQ-81 are still open.
- `signature.test.ts`: the secret and the HMAC vector are joined from parts at run time; no gitleaks allowlist entry. Not verified with gitleaks itself (not installed here).
- Merged `backend/invite-first` into this branch (HANDOVER and schema test conflicts resolved by keeping both sides).

## QA round follow-ups (PR #84)

- A1: Removed SM-DEF-01's `it.fails` pin and defect annotation on the `backend/dedupe-canonical` stack; replaced the harness sanity probe with an unrelated unreachable transition. PR #84 is stacked on #73. `git diff --check` passed. Vitest, lint, typecheck and full test suite were not run because dependencies are unavailable in this environment (`pnpm` cannot create `/home/agent/.local/share/pnpm`).
- A2: Task 1 (`qa/vitest-jsx`) was resolved by merged PR #50 (Vitest projects); closed.
- A3/A5: Updated the PR #60 security review to map F-01 through F-07 to replacement PRs #61, #62, #81, #58, #78 and #59. The replacements are open; original-pin runs were not performed in this pass, so none is newly marked independently verified. PR #25's old no-file security review is no longer needed as a standalone review; the founder owns closing it.
- A4: Updated PR #74 with the exact request `@axe-core/playwright@^4.10.2`, rationale, and explicit not-run status for browser specs. The structural audit and Playwright specs already exist on that branch.
- A7: PR #86 adds R10/R19 settlement tests, replaces the resolved GAP-07/GAP-11 TODOs, and keeps OQ-63 as `it.fails`.
- B1: Reviewed Backend PR #85 and added the missing cross-tenant DB test as an expected failure in stacked PR #89 (OQ-49 still open).
- B3: PR #87 adds URL canonicalization cases for private numeric/IP aliases and DNS aliases, with the unresolved SSRF cases pinned as expected failures.

## backend/flags-guard: founder list of 7 Dec (items 5, 8, 9)

- **Comp pass (item 5):** `POST /api/v1/operator/passes` with `Authorization: Bearer $OPERATOR_SECRET` and `{"startup_id","kind":"campaign"|"founding_annual","reason"}` creates an active pass at amount 0 (deal limit from config; Founding Annual takes a seat and the founding number and ends in 12 months). One audit row: actor kind `operator`, action `pass.comp_grant`, with the reason. 401 for a missing or wrong secret (same body), 422 for a bad body or a reason outside 3 to 200 characters, 409 `seats_taken` or `pass_already_open`. New variable `OPERATOR_SECRET` (at least 32 characters, not the cron secret; in `.env.example`; Ops sets it per environment). Not idempotent: a second Campaign comp pass is a second pass. A request needs no session, so it is classified `secret` in the route audit. Logic: `grantComp` in the pass service and repository (tested against Postgres on `backend/passes`).
- **Pass tick step (item 9):** already ran in the tick as `pass_reconcile` (release lapsed seat holds, fail unpaid Campaign checkouts after 30 days, end passes at 12 months). It now also counts the released holds, and has a test for the hold release and the step's count.
- **Rate-limit test failure (item 8):** the test itself is sound. The Postgres log shows `ERROR: tuple concurrently updated` on `alter role bp_app login password ...`, the test harness's role setup, at the same minute as each failing run (12:29 and 12:31 UTC on 7 Dec, plus earlier ones). The harness repeated that statement for every test database. It now runs it only while the role cannot log in. Not reproduced under 540 concurrent database creations in one process group with the old code, so the exact interleaving that slipped past the harness's advisory lock is not proven; the change removes the repeated write, which is what the error needs. Watch the next CI runs.

## backend/invite-first: invite fields and the `/invite/[token]` contract (founder list of 7 Dec, item 7)

The page `/invite/[token]` is Frontend's; it reads these. Every response is `private, no-store`; token routes also send `referrer-policy: no-referrer`. The token is never logged, never put in analytics, and never stored (only its SHA-256).

- `GET /api/v1/invites/{token}` (no session needed; per-address rate limit). **Open invite** → 200 `{ state: "open", startup_name, founder_name | null, offer_title | null, founder_note | null, deliverables: [{seq, title, due_in_days}], usage_rights | null, payment_schedule, terms_hash, terms, expires_at, invited_address (masked) | null, open }`. `terms` is the frozen money terms. `deliverables` is the plan the deal will start with (`plannedDeliverables`, the same function the deal service uses): due dates start when the creator confirms the terms, so they are days after that, not calendar dates. `usage_rights` and `payment_schedule` are the offer's values now (the frozen terms hold money terms only). **Accepted, and the caller is the signed-in creator who accepted** → 200 `{ state: "accepted", startup_name, offer_title, accepted_deal_id }`. Anything else (unknown, expired, revoked, declined, accepted by someone else, or accepted with no session) → the same 404 "not open".
- `POST /api/v1/offers/{offerRef}/invites` and `.../invites/{inviteId}/resend` (founder, Origin + required Idempotency-Key) → founder view plus `private_link_path: "/invite/<token>"`, once. The list never has it and the token cannot be recovered later (resend makes a new one and the old one stops working). Showing or copying the link is the design's call (#119 says no copied link unless the contract allows: this is the contract if you want it; leaving it out of the UI is also fine).
- Founder view (create, list, resend, revoke): `{ invite_id, status, invitee_email, expires_at, send_count, max_sends, created_at, delivery_state, accepted_deal_id }`. `delivery_state` is `pending` (queued), `sent` (handed to the sender, not "delivered" or "read"), `failed`, `not_sent` (suppressed) or `unknown` (no record).
- **Assumptions, tell me if wrong:** "private link" is read as the founder's invite link above, not a product or tracking link; "payment days" is not stored per offer anywhere in the backend (the 7-day default is a Frontend constant), so the API gives `payment_schedule` instead and no number of days. If you need days, that is a decision about the data model.
- Shared helper: `src/server/domain/deliverable-plan.ts`; the deal service now builds its deliverables from it (same titles and spacing as before).

## 6 December — Designer / Content: PR #119 S1–S5 and invite-first copy refresh

- Merged current main into the draft PR branch without force/rebase; maintained all existing handover entries. The work is documentation/content only.
- Revised `docs/design/pricing-and-invite.md`: $16.34 upward illustrative per-deal display with explicit note that conventional half-up on $49 / 3 gives $16.33; adopted proposed ADR-034 masked-email states and proposed ADR-035 constant identifiers; annual up to 10 active deals per offer and 20 founder seats pending founder confirmation; material frozen terms fully visible above Accept; YouTube official API label and non-YouTube creator-reported label; founder-gated seller/refund/renewal placeholders.
- Replaced the board-first homepage draft in `docs/launch/landing-page-copy.md` with a flag-aware invite-first hero and one CTA; replaced old founder FAQ content with a link to the updated version. Added `docs/launch/invite-first-copy-119.md`: initial, reminder and final invite email drafts, founder FAQ, and missed-delivery explainer; no delivery or automation claimed.
- Targeted string inspection of the four modified documents: prohibited substring `funded` was absent; prohibited source-code terms were absent; obsolete “unlimited” claim absent. QA review note posted on #119 about false positives caused by a common refund-status word and the rounding discrepancy. No automated repo test ran.
- Attempted `HOME=/tmp/agent-home pnpm install --frozen-lockfile` in the available container, but it failed with exit 127: `pnpm: command not found`. No authenticated local repository checkout is mounted. No lint/typecheck/unit test was run; use observed GitHub CI only.
- **Open:** founder/counsel must approve actual refund terms, seller identity and renewal terms; founder must confirm whether the 20 limit refers to seats rather than deals and approve ADR-034/035 mechanics; QA must resolve the arithmetic illustration inconsistency and test the live feature flags, full terms, masked email, evidence labels, emails, privacy and accessibility after implementation.

## 7 December — Designer/Content founder follow-up for PR #119

- Accepted founder ruling: wrapper-links ADR retains 034; invite-first is ADR-038. Updated the design specification and invitation copy references to ADR-038; Backend owns separate changes on #124 and code comments.
- Corrected the Campaign Pass 3-deal illustration to **$16.33 half-up** and removed the prior upward-ceiling illustration from the active copy documents.
- Specified **256-bit** random invitation token, **seven days from latest send**, separately from the **15-minute sign-in link**. Documented founder-approved Backend outbox handling: encrypt token-bearing payloads with AES-256-GCM using a key derived from `INVITE_HASH_SECRET`; sender decrypts and blanks payload; purge blanked payloads at expiry. No new secret or dependency.
- Files: `docs/design/pricing-and-invite.md`, `docs/launch/invite-first-copy-119.md`, `docs/launch/landing-page-copy.md`, this handover. Merged latest main into the branch; no changes to main, no force push, no code execution or email send.
- QA needs to align tests with the corrected cent rounding, token strength and expiry, encrypted outbox lifecycle. No new automated tests were run locally. Runtime implementation is not claimed.
