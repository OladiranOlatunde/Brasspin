# Review: database test coverage for tenant isolation and append-only

> **Update, 7 December 2026 (B-0, ADR-041 proposed).** The application now uses `pg` through `drizzle-orm/node-postgres`, and `@neondatabase/serverless` is removed. The statements below that the only installed client is the Neon HTTP driver, that no driver can reach a Postgres service container, and that `pg` must be added, describe the position on 5 December and are kept as history. Today the harness and the application use the same driver and `src/db/transaction.db.test.ts` proves a multi-statement rollback on plain Postgres.


**Task:** QA step 4, review Backend's `*.db.test.ts` for tenant isolation and append-only coverage.
**Branch:** `qa/db-tests-review`, from `origin/main` at `b1afd09`.
**Date:** 4 December 2026.
**Author:** QA / Security / Test Engineer.

Status vocabulary is used strictly (AGENTS 14): *verified*, *unverified*, *missing*, *blocked*.

---

## 1. Headline

**There are no `*.db.test.ts` files.** The review's premise cannot be satisfied because the files do not exist. This is *verified*, not assumed: see section 2.

Consequences:

- The CI `db` job is green but proves nothing about the database (section 3).
- No test asserts Postgres row-level security, the append-only role, or cross-tenant denial at the database layer (sections 4 and 5).
- The two database guarantees the PRD and ADR-016 require are *missing* as automated evidence. They are not *unverified* — they are *untested*, and the underlying migrations are partly *missing* too.

This is a coverage report, not a code change. It names the exact tests to add, who owns each, and what blocks them.

---

## 2. Evidence that no `*.db.test.ts` exists

Each command was run on this checkout. Output summarised.

| Check | Command | Result |
|---|---|---|
| Working tree | `Get-ChildItem -Recurse -Filter "*.db.test.ts"` | none |
| Tracked files | `git ls-files` filtered for `*.db.test.ts` | none |
| Every remote branch | `git ls-tree -r --name-only <branch>` for all 20+ `origin/*` branches | none |
| Every local branch | same, over `git branch` | none |
| Entire git history | `git log --all --diff-filter=A --name-only` for `db.test.ts$` | none |
| Other checkouts | recursive search of every sibling checkout under `Documents` | none |

So the files are absent from the branch that would hold them (`backend/migrations-rulings`), from the security branches (`fix/security-*`), and from all history. This is not a merge-race or a rebase loss; the files were never written.

The vitest gate that is meant to run them is correct and present (`vitest.config.mts` line 4-5): `*.db.test.ts` is excluded unless `DATABASE_URL` is set. The gate has nothing to gate.

---

## 3. The CI `db` job cannot provide database coverage

`.github/workflows/ci.yml` (lines 77-111) starts a `postgres:16` service and sets
`DATABASE_URL` pointing at the service container's `_test` database, then runs `pnpm test`.

Three problems, all *verified* against the repository:

1. **No tests run.** With `DATABASE_URL` set, vitest would include `*.db.test.ts`; there are none, so the job executes exactly the same suite as the `checks` job. A green `db` job is not evidence of anything database-specific.
2. **No migrations are applied.** The job never calls `pnpm db:migrate` (the script exists, `package.json` line 22). Even when tests are added, they would run against an empty schema unless the workflow changes.
3. **No driver can reach the service container.** The only installed Postgres client is `@neondatabase/serverless` (`pnpm-lock.yaml`), which talks HTTP to a Neon endpoint. Neither `pg` nor `postgres` is in `package.json`, `pnpm-lock.yaml` or `node_modules`. A plain `postgres://…@localhost` URL is not usable by `src/db/client.ts`. The `db` job therefore cannot exercise the service container even after tests exist, without either adding `pg`/`postgres` (Backend, `package.json`) or pointing the job at a Neon branch.

This is the most important finding: a database job that cannot touch a database is worse than no job, because it signals coverage that does not exist.

---

## 4. What the migrations actually contain

On `origin/main`, `drizzle/` holds three migrations: `0000_extensions.sql`, `0001_core_schema.sql`, `0002_auth_adapter.sql`.

- **No `CREATE POLICY`, `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`** anywhere. RLS is *missing* on main.
- **No `CREATE ROLE`, `GRANT`, `REVOKE`** anywhere. The append-only application role is *missing* on main.

The role and grants exist only on the unmerged `origin/backend/migrations-rulings` branch:

```
drizzle/0004_app_role_grants.sql
  CREATE ROLE bp_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  GRANT SELECT, INSERT ON audit_log, settlements, payment_confirmations, receipts,
                           click_events, conversion_events TO bp_app;
  REVOKE UPDATE, DELETE, TRUNCATE ON (same six tables) FROM bp_app;
  GRANT UPDATE (is_public, allow_search_engines, show_spend, voided_at) ON receipts TO bp_app;
```

That migration matches ADR-016 §2.2 and is the prerequisite for the append-only tests. Until it merges, the tests cannot run anywhere.

---

## 5. What the specifications require

### 5.1 Tenant isolation (PRD §10.10, AGENTS §7)

> "every route calls a central `can(user, action, resource)`; Postgres row-level security on tenant-owned tables as defence in depth, using `SET LOCAL app.user_id`; tests assert that user A cannot read or write user B's rows for every route."

Required automated evidence:

- [ ] A policy set exists per tenant-owned table (select, insert, update, delete). **Blocked on OQ-49**: no document lists which of the 32 tables are tenant-owned or the policy for each. `docs/architecture/open-questions.md` OQ-49 states directly: "The access matrix tests (QA step 3) have nothing to be written against."
- [ ] As user A, `SELECT` of user B's row returns zero rows for every tenant-owned table.
- [ ] As user A, `INSERT`/`UPDATE`/`DELETE` touching user B's row is refused.
- [ ] Anonymous access tested separately (no `SET LOCAL` / no session).
- [ ] `SET LOCAL app.user_id` is per request transaction and survives the Neon pooler (OQ-48).

### 5.2 Append-only (ADR-016 §5, PRD §10.7.1 rule 3)

> "PostgreSQL-backed, no mocks: as App, `UPDATE`, `DELETE` and `TRUNCATE` on each of the six tables fail with SQLSTATE 42501; `UPDATE` of the four `receipts` columns succeeds and of any other column fails; App owns no table and lacks `BYPASSRLS`."

The six tables: `audit_log`, `settlements`, `payment_confirmations`, `receipts`, `click_events`, `conversion_events`.

Required automated evidence:

- [ ] `UPDATE` on each of the six fails with SQLSTATE `42501` as `bp_app`.
- [ ] `DELETE` on each of the six fails with `42501`.
- [ ] `TRUNCATE` on each of the six fails with `42501`.
- [ ] `UPDATE receipts SET is_public|allow_search_engines|show_spend|voided_at` succeeds; any other column fails.
- [ ] `bp_app` owns no table and `rolbypassrls = false`.
- [ ] (Adjacent, ADR-016 §2.3) missing `Idempotency-Key` on each in-scope POST returns 422; a replay returns the first response.

---

## 6. What coverage does exist today

These are *existing implementation* and are worth keeping; they do not substitute for the database tests above.

| Where | What it proves | Limit |
|---|---|---|
| `tests/security/auth-and-offers-review.test.ts` lines 78-172 | In-memory policy and service layer: user B cannot read A's draft (404 not 403), cannot publish A's draft (404) or A's live offer (403), sees no owner-only field, response is `private, no-store`. | The file says it itself: "It does NOT prove Postgres RLS, which does not exist yet for offers." |
| `src/server/policy/can.test.ts` ("cross-tenant") | The `can()` policy denies another user even when the offer is live and readable. | Pure function; no database. |
| `src/server/offers/service.test.ts` ("who may publish (cross-tenant)") | The service refuses a non-owner publish. | In-memory repository. |
| `src/server/startups/handlers.test.ts` ("authorization and tenant isolation") | The startups handler denies cross-tenant reads/writes. | In-memory repository. |
| `tests/state-machine/state-machine-spec.test.ts` lines 288-300 | Six `NEEDS-DB` todos that name the exact missing database tests (audit row atomicity, race on one row, idempotent accept, no direct status UPDATE, append-only). | `it.todo` — not executed. |
| `src/db/schema.test.ts` | Schema shape, integer cents, enum CHECKs, migration text has no float types. | Static; never connects to a database. |

The policy and service tests prove the application layer is the first line of defence. They do not prove the database refuses a bug or a SQL injection in that layer, which is the whole point of RLS and the append-only role (AGENTS 6: "the browser is untrusted"; PRD §10.10: RLS "as defence in depth").

The `NEEDS-DB` todos are the correct placeholders. This review does not duplicate them; it records that the files they describe do not exist and why.

---

## 7. Recommended tests (files, cases, owner)

These are *proposals* for the lane that writes them; QA can write them once the prerequisites land. None were added in this PR.

**File:** `tests/db/append-only-role.db.test.ts` (owner: QA, after `0004_app_role_grants.sql` merges)
Connects as `bp_app`, not the owner. Cases:

```
it.each(SIX_TABLES)("%s refuses UPDATE", …)      // expect SQLSTATE 42501
it.each(SIX_TABLES)("%s refuses DELETE", …)
it.each(SIX_TABLES)("%s refuses TRUNCATE", …)
it("receipts allows UPDATE of exactly the four columns", …)   // and refuses a fifth
it("bp_app owns no table and has no BYPASSRLS", …)
```

**File:** `tests/db/tenant-isolation.db.test.ts` (owner: QA, after OQ-49 is answered and the RLS migration merges)
For each tenant-owned table and each of select/insert/update/delete: set `app.user_id` to A inside a transaction, attempt B's row, assert zero rows or `42501`; then run the same as anonymous. This is blocked on OQ-49 — there is no policy set to test.

**File:** `tests/db/idempotency.db.test.ts` (owner: QA, after the `Idempotency-Key` store is decided, OQ-43/OQ-56)
Missing key → 422 on each in-scope endpoint; replay within 24 h → first response; same key, different body → 422.

**Harness prerequisite (Backend):** the CI `db` job must (a) run `pnpm db:migrate`, (b) create the owner and `bp_app` roles, and (c) use a driver that can reach the service container. Without `pg`/`postgres`, or a Neon branch, the job cannot run these tests.

---

## 8. Findings summary

| ID | Finding | Status | Owner |
|---|---|---|---|
| DB-01 | No `*.db.test.ts` exists on main, any branch, or in history | verified, missing | QA |
| DB-02 | CI `db` job runs no db tests, applies no migrations, has no TCP driver | verified, missing | Architect / Backend |
| DB-03 | No RLS policies in any migration on main | verified, missing | Backend (blocked on OQ-49) |
| DB-04 | Append-only role grants exist only on unmerged `backend/migrations-rulings` | verified, unmerged | Backend |
| DB-05 | Cross-tenant RLS tests blocked: policy set unspecified | blocked | Architect (OQ-49) |
| DB-06 | Append-only role tests not written though the grant design is settled | verified, missing | QA |
| DB-07 | In-memory tenant tests exist and are honest about their limit | verified, partial | QA |

---

## 9. Needs another lane

- **Backend:** merge `backend/migrations-rulings` (or move `0004_app_role_grants.sql` to main) so the append-only tests have a role to test; add `pg` or `postgres` as a dev dependency, or document a Neon-branch test target; add the `db:migrate` and role-creation steps to the CI `db` job.
- **Architect:** answer OQ-49 (per-table RLS policy set). Cross-tenant database tests cannot be written before it.
- **QA (follow-up, after the above):** write `tests/db/append-only-role.db.test.ts`, then `tenant-isolation.db.test.ts` and `idempotency.db.test.ts`. Each must be run against a real Postgres before it is claimed as passing.

---

## 10. Limits of this review

- No database was available on the authoring machine: Docker daemon was not running and `DATABASE_URL` was unset. Every statement above is from static inspection of the repository and CI configuration, which is sufficient to prove the files are absent and the job is inert, but no SQL was executed.
- The Neon-HTTP-versus-local-Postgres claim is from the installed dependency set (`@neondatabase/serverless` only; no `pg`/`postgres`), not from a connection attempt.
- OQ-49 and OQ-43/OQ-56 are open decisions; this review records them as blockers rather than resolving them.

Status: `READY` as a review. No test was run and none is claimed to pass.
