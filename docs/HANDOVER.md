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

## 5 Dec 2026: D YouTube-only post-live check (Claude Code, Backend Engineer)

Founder decision 3: only YouTube posts are verified automatically, through the official YouTube Data API v3 (`videos.list`, parts `status` and `snippet`). Every other platform stays creator-reported; the UI must say so.

- `src/server/youtube/`: `video-id.ts` (the 11-character id from watch, youtu.be, shorts, live, embed links on youtube hosts only), `client.ts` (fixed host `www.googleapis.com`, key in the `x-goog-api-key` header, 5 s timeout, `redirect: "error"`; **the creator's URL is never fetched**, only the id), `evaluate.ts` ("live" = exists, `uploadStatus` processed, `privacyStatus` public; disclosure markers looked for in the description only when the offer requires one), `live-check.ts` (the tick step), `repository.drizzle.ts`.
- New tick step `youtube_live_check`. Posts logged in the last 7 days (`LIVE_CHECK_MAX_AGE_DAYS`) on `posted` or `fix_requested` deliverables of active deals; not live yet, or API error: asked again after 6 hours (`LIVE_CHECK_RECHECK_HOURS`); live: never again. An HTTP error (quota, bad key) stops the run for this tick. It never changes a deliverable's status and never rejects a post.
- Without `YOUTUBE_API_KEY` the step does nothing and every post stays creator-reported. The key is read per request (`readYoutubeApiKey`).
- The result is recorded as an `audit_log` row (`deliverable.post_live_checked`, system actor, `after: {post_id, video_id, live, disclosure_found, reason}`) and the video id is kept in `deliverable_posts.platform_post_id`.

**Gap (needs founder approval, data model):** no column holds the verdict, so the founder's page cannot read it through the API yet. A `live_checked_at` and `live_status` on `deliverable_posts` (or reading the latest audit row through a new endpoint) is needed before the UI can show "Confirmed live on YouTube". Until then the check is recorded but not shown. **Unverified:** the quota cost and limits of the YouTube Data API for this key; the disclosure marker list (`DISCLOSURE_MARKERS`) is my default, the PRD names none; public-only (not unlisted) as "live" is my default.

**Needs another lane:** ops to set `YOUTUBE_API_KEY` (a restricted key, YouTube Data API only) and add it to `.env.example`; frontend copy: "Checked on YouTube" for YouTube posts, "Reported by the creator" for every other platform.

**Update (founder decision, 5 Dec):** migration `0008_post_live_check` adds nullable `live_checked_at` and `live_status` (`live`, `not_live`, `unknown`, checked by a constraint) to `deliverable_posts`. The check now writes them in the same statement as the audit row, and the tick lists a post again only while `live_status` is not `live` and `live_checked_at` is older than 6 hours. This closes the data-model gap above; the founder's screen can read `live_status` and `live_checked_at` from the post. Other platforms stay null (creator-reported).
