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
