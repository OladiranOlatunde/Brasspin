# Review note: migration 0013 `rls_system_role_helpers` (RLS group 1, step 1 of 2)

**Date:** 8 December 2026 · **Lane:** Backend 2 · **Branch:** `backend2/rls-schema-bp-system` · Spec: ADR-042 (accepted design, founder ruling 4 of 7 Dec).

## Split

The ADR asks for the policies and the service moves in one PR, because a table with RLS and no identity returns nothing. Group 1 (`deal_invites`, `passes`, `deals`) is read by about ten repositories and runtimes, including the money chain (Backend 1: statements, mark-paid, acknowledgement, disputes). That is not one reviewable diff, so it is split, as the task allowed:

- **This PR (A1):** the role, its grants, the three helpers, `withSystem`, `getSystemDatabase`, `DATABASE_SYSTEM_URL`. No RLS is enabled and no policy exists, so **no query changes behaviour**. A catalog test asserts exactly that.
- **A2 (after A1 merges, next migration number):** enable RLS and the policies on the three tables, move their call sites onto `withTenant` or `withSystem`, the cross-tenant tests as `bp_app`, the `EXPLAIN` plans.

## What 0013 adds

| Object | Detail | Why |
|---|---|---|
| Role `bp_system` | `CREATE ROLE ... NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`, inside an `IF NOT EXISTS` guard (idempotent). No password. | ADR-042 3.2, option (c). An operator sets the login out of band (`ALTER ROLE bp_system LOGIN PASSWORD ...`), as for `bp_app` in 0004. |
| No role links | No `GRANT <role> TO <role>`, no `INHERIT`. | A `bp_app` connection must not be able to `SET ROLE bp_system`. Tested on Postgres: both directions fail with 42501, and `pg_auth_members` has no row naming either role. |
| Grants | `USAGE` on schema `public`; `SELECT, INSERT, UPDATE` on `deal_invites, passes, deals`. No `DELETE`, no `TRUNCATE`, no default privileges. | Least privilege for the first group (ADR table: system inserts deals from an invite, updates passes and invites). Each later group migration adds the grants its own tables need. Tested: `users`, `startups`, `offers`, `settlements`, `audit_log`, `sessions` are refused with 42501. |
| `app_user_id()` | `SECURITY DEFINER STABLE`, `search_path = pg_catalog, public`. Returns the uuid in `app.user_id`; null when unset, empty or not a uuid shape (so a forged malformed value is "nobody", not an error). | Policies read identity only through these. |
| `app_startup_id()`, `app_creator_id()` | Same attributes. `startups.owner_user_id = app_user_id()` and `creators.user_id = app_user_id()`, `LIMIT 1` (both columns are unique). Names are schema-qualified. | Bypass RLS on `startups` and `creators` (the owner is not forced, ADR 3.5), so no policy recurses. |
| `EXECUTE` | `REVOKE ALL ... FROM PUBLIC`, then `GRANT EXECUTE ... TO bp_app`. | A new function is executable by PUBLIC by default. `bp_system` cannot call them (tested, 42501): it needs no identity. |

## Checks

- Additive; no data migration; safe to apply before any code change.
- Existing `migrations.test.ts` grant tests read only `bp_app` grants and still pass; new static tests read 0013 (no password, no role links, the exact `bp_system` grant, helper attributes).
- Numbering: main has 0011; #170 holds 0012 (outbox, renumbered, not merged when this was written). The "no gaps" test in `migrations.test.ts` therefore fails on a base without 0012: **this PR's CI is red on that one test until #170 merges**. Everything else is green with #170's file present. The 0013 snapshot is #170's 0012 snapshot with a new id, so the next `drizzle-kit generate` does not re-emit the outbox columns.

## Plan for A2 (not built here; for the reviewer to challenge)

- Policies, one per command per role, exactly as ADR 4: `deal_invites` S-scoped select, insert (`created_by_user_id = U`), update; `passes` S-scoped select, insert; `deals` select `startup_id = S or creator_id = C`, insert `startup_id = S`, update by party; no delete. `bp_system`: `using (true) / with check (true)` on select, insert, update, bounded by the grants above.
- Index check: `deals` already has startup and creator indexes (verify in the plan), `passes_startup_idx (startup_id, status)`, `deal_invites` by `startup_id`. A2 records `EXPLAIN (ANALYZE, BUFFERS)` on thousands of seeded rows and adds an index only for a named query.

## Not run here

No policy exists yet, so there is nothing to `EXPLAIN` and no cross-tenant test as `bp_app` for group 1: both are A2.
