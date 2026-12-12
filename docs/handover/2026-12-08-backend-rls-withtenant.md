# RLS part 1: ADR-042 amended and the withTenant wrapper (PR number set on opening)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/rls-withtenant-wrapper · **Base:** main

## What changed and why
Founder ruling 4 (7 Dec 2026): RLS is not waived. ADR-042 is now *accepted design*; built status is "wrapper only". The ADR records: the `withTenant` identity wrapper; the system path as a separate login role `bp_system` with its own pool (a transaction-local setting or `SET ROLE` from the `bp_app` login is one statement from every tenant, a separate login is not); anonymous denial; helper functions; no FORCE in V1 and why; pool rules; a policy table for every table in `src/db/schema`; PR order; EXPLAIN requirement. `src/db/tenant.ts` implements `withTenant` so Backend 1 can code against it. No migration, no policy, no `withSystem` (it needs the role).

## Files
- `docs/adr/ADR-042-row-level-security-for-tenant-tables.md` (rewritten)
- `src/db/tenant.ts` (new), `src/db/tenant.db.test.ts` (new, real Postgres as `bp_app`), `src/db/tenant.static.test.ts` (new, grep test)
- this file

## What I ran and saw
See the PR body for the command output and counts.

## Open issues and risks
- Path is `src/db/tenant.ts` (next to `connect.ts`), not `src/server/db`: `src/db` is where the pool and `Database` type live.
- One pre-existing session-scope `set_config(..., false)` in `src/server/applications/repository.db.test.ts` (an `it.fails` OQ-49 marker) is allow-listed in the grep test; the policy PR for `applications` rewrites it.
- Auth.js adapter, session lookup, invite-token and link-page lookups run before identity: they need `withSystem` before RLS reaches `users` and friends.
- Render pooler mode is not verified (hosting not provisioned). The design is safe under transaction pooling.
- `bp_system` needs a second secret (`DATABASE_SYSTEM_URL`) and pool: founder/Architect to approve.

## Decisions needed
Architect: approve the policy table and the `bp_system` mechanism. Founder: confirm "not waived" overrides the waiver recommendation (Architect already flagged).

## Next steps
PR 2: migration `0011` (renumber if Backend 1 lands first): `bp_system` role and grants, helper functions, RLS and policies on `deal_invites`, `passes`, `deals`, `withSystem`, `getSystemDatabase`, `DATABASE_SYSTEM_URL` in env and `.env.example`, catalog and cross-tenant tests as `bp_app`, EXPLAIN on seeded data; switch the invite, pass and deal services to `withTenant`/`withSystem` in the same PR.
