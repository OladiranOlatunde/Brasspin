# RLS group 1, step 1: bp_system role, identity helpers, withSystem (PR number set on opening)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/rls-schema-bp-system · **Base:** main

## What changed and why
ADR-042 (RLS not waived). This is A1 of a two-step split: migration `0013` creates the `bp_system` login role (NOLOGIN, no password, NOBYPASSRLS, not linked to `bp_app`), its grants on `deal_invites`, `passes`, `deals` (select, insert, update), and the helpers `app_user_id()`, `app_startup_id()`, `app_creator_id()` (security definer, pinned `search_path`, EXECUTE for `bp_app` only). Code: `getSystemDatabase` (own pool, `DB_SYSTEM_POOL_MAX` = 4), `withSystem` (asserts `current_user = 'bp_system'`), `readSystemEnv` (`DATABASE_SYSTEM_URL`, no fallback to `DATABASE_URL`, fails closed in every NODE_ENV, refuses a value equal to `DATABASE_URL`), `.env.example`, and a test-harness `systemUrl`/`system()`.
**No RLS is enabled and no policy exists**: nothing changes at runtime. Why split: the three tables are read by about ten repositories including Backend 1's money chain; see the review note.

## Files
`drizzle/0013_rls_system_role_helpers.sql`, `drizzle/meta/0013_snapshot.json`, `drizzle/meta/_journal.json`, `src/db/system.ts` (new), `src/db/system.db.test.ts` (new), `src/db/connect.ts`, `src/db/client.ts`, `src/db/connect.test.ts`, `src/db/db-harness.test-utils.ts`, `src/db/migrations.test.ts`, `src/config/env.ts`, `src/config/env.test.ts`, `src/config/constants.ts`, `.env.example`, `docs/architecture/review-migration-0013-rls-group-1.md`, ADR-042 status line. No service, runtime or Backend 1 file touched.

## What I ran and saw
See the PR body.

## Open issues and risks
- CI: the migration "no gaps" test fails until #170 (outbox, 0012) merges. Merge #170 first, then this.
- Ops must create the `bp_system` login and set `DATABASE_SYSTEM_URL` before A2 deploys; until A2 nothing reads it.
- A2 touches Backend 1 call sites (deals, payments, statements, acknowledgement, deliverables, tracking read `deals`): coordinate.

## Decisions needed
Founder is confirming the second login (bp_system). Order of merge between #170 and this PR.

## Next steps
After merge: A2 = migration 0014 (renumber if main moved): enable RLS and one policy per command per role on the three tables, move call sites to `withTenant`/`withSystem`, the cross-tenant tests as `bp_app`, rewrite the OQ-49 `it.fails`, EXPLAIN on seeded data.
