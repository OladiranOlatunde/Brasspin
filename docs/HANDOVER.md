# Handover log

Newest entry last. One entry per meaningful piece of work (CLAUDE.md section 7).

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

## 5 Dec 2026: Backend round 3, B2 to B6 (Claude Code, Backend Engineer)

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

## 5 Dec 2026: B8 tick (Claude Code, Backend Engineer)

`POST /api/cron/tick` (PRD 10.11), bearer secret `CRON_SECRET` (32+ characters). Exempt from the Origin check (OQ-60, approved as recommended) because it authenticates by secret; a wrong or missing secret is 401 with one body for both, compared in constant time over SHA-256 digests. Without `CRON_SECRET` or `DATABASE_URL` it answers 500 and does nothing. It assumes no scheduler: any client that can send a POST with a header every 5 minutes works (an external cron service, a scheduled GitHub Actions workflow, a small worker). Vercel Hobby cron cannot run every 5 minutes, so none is configured and `vercel.json` is untouched.

Steps, in order: T1 application auto-close (7 days, C-05), the 72-hour terms expiry (from #106; the PRD lists no tick step for it, OQ-37), T13 offer extension, T13 offer expiry. Each step is one statement with `FOR UPDATE SKIP LOCKED` and a batch limit of 200, so it is safe to re-run and a step cannot use the whole 55-second budget. A failing step is reported by name and code and the rest still run; a step not started when the budget is spent is skipped until the next tick. The response is 200 with a per-step report.

**Defaults taken (not in the PRD):**
1. `reliability_events.subject_id` is polymorphic and the PRD does not say what a founder subject is. `no_response_7d` uses the startup owner's `users.id`, with `deal_id` null. Confirm or give a rule.
2. An offer's extension adds 30 days to the existing `listing_ends_at` (the PRD says `+= 30d`), not to now.
3. Only `live` offers are extended and only `live` or `filled` offers expire, as the offer machine says. A paused offer past its end stays paused.

**Not built (steps T2 to T12, T14 to T20):** each needs a feature that does not exist yet, and is added with that feature in B9. The notices ("E-20/E-21", the auto-close notice to the creator) need the outbox and emails, which are another lane.

**Needs another lane.** Ops: set `CRON_SECRET` and schedule the POST (also add `CRON_SECRET` to `.env.example`). Emails: the auto-close notice and E-20/E-21.

## 5 Dec 2026: B9 US-06 deliverables (Claude Code, Backend Engineer)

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

# Handover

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
