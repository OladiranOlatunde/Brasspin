# ADR-042: Row-level security on the tenant tables

| | |
|---|---|
| **Status** | **Accepted design** (founder ruling 4, 7 December 2026: "Not waived. Execute them now."). **Built status: wrapper, system role and helpers (migration 0013, `withSystem`, `getSystemDatabase`); no policy and no RLS yet.** `withTenant` is in `src/db/tenant.ts`. The group 1 policies (`deal_invites`, `passes`, `deals`) and the service moves are the next PR (A2). Until it merges the database enforces nothing new. |
| **Date** | 7 December 2026; amended 8 December 2026 |
| **Author** | Backend Engineer |
| **Resolves** | OQ-49 (per-table RLS policy set); Codex review findings on #124 (`deal_invites`) and #126 (`passes`) |
| **Changes PRD text?** | No. PRD 10.10 names RLS for four tables only; `AGENTS.md` section 7 asks for a policy set on every tenant-owned table. |
| **Reading of the ruling** | The Architect flagged that "not waived" overrides the earlier recommendation of this ADR (waive for the soft launch). This amendment follows the ruling: RLS is built before launch. If the founder meant otherwise, the design below is still the plan for when RLS lands. |

## 1. Context

*Fact.* No migration enables row-level security and no table has a policy (`grep` of `drizzle/*.sql`, `0000` to `0010`). The runtime role `bp_app` is not an owner, not a superuser and has no `BYPASSRLS` (`0004_app_role_grants.sql`), so policies will bind it. Tenant isolation today is application-layer: services look up the caller's startup or creator and answer `not_found` for anything else, and `src/server/cross-tenant.db.test.ts` tests that. `AGENTS.md` section 7 asks for a reviewed policy set per tenant-owned table and a test that user A cannot read or write user B's rows.

*Fact.* The tables, read from `src/db/schema`: `users`, `accounts`, `sessions`, `verification_tokens` (Auth.js), `startups`, `pixel_sites`, `creators`, `social_accounts`, `offers`, `offer_payments`, `deal_invites`, `invite_suppressions`, `passes`, `applications`, `deals`, `deliverables`, `deliverable_posts`, `deadline_extensions`, `deal_feedback`, `settlements`, `payment_confirmations`, `receipts`, `stripe_connections`, `purchases`, `bonus_unlocks`, `tracking_links`, `click_events`, `conversion_events`, `metric_snapshots`, `evidence_uploads`, `notifications_outbox`, `alert_subscriptions`, `claim_tokens`, `reports`, `reliability_events`, `integrity_flags`, `webhook_events`, `audit_log`, `rate_limit_counters`, `idempotency_keys`.

## 2. Decision

*Approved by the founder ruling above (the design); the policy text in section 4 is a proposal until each group PR is reviewed.*

RLS is enabled on the tenant tables as defence in depth beneath `can()`. It does not replace `can()`; it catches the query that forgot a filter.

## 3. Design

### 3.1 The request identity: `withTenant`

```ts
// src/db/tenant.ts
export type TenantRole = "user" | "operator";
export type TenantContext = { userId: string; role: TenantRole };
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export class TenantContextError extends Error {}
export function withTenant<T>(db: Database | Tx, ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T>;
```

Behaviour (built, tested on real Postgres as `bp_app`):

1. `userId` must be a uuid and `role` one of the two values, checked **before any SQL**; the error never contains the rejected value.
2. It opens `db.transaction` and runs `select set_config('app.user_id', $1, true), set_config('app.role', $2, true)` with both values as bind parameters (`is_local = true`: the setting ends at COMMIT or ROLLBACK).
3. It calls `fn(tx)`. Every query of the request uses `tx`.
4. Nested `withTenant(tx, sameCtx, ...)` reuses the same transaction. A different context throws `TenantContextError`. A transaction that `withTenant` did not open, or one that has ended, is refused.

Usage:

```ts
const deals = await withTenant(db, { userId: session.userId, role: "user" }, (tx) => dealRepository(tx).listMine());
```

`app.role` is **reserved**. No policy may grant access from `app.role` alone, because a value that can be forged must not widen access. Operators act through the system path (3.2).

### 3.2 The system path: a separate login role, `bp_system`

Webhooks (Polar, conversions), the 5-minute tick, the `/ops` area, event ingest, the Auth.js adapter, the invite-token and tracking-link lookups (callers with a token, not a session) and the email sender act for nobody, or for a credential other than a session. They need cross-tenant access.

**Decision: a second Postgres login role `bp_system`, with its own connection string (`DATABASE_SYSTEM_URL`) and its own small pool, and no membership link to `bp_app`.** Policies name it explicitly (`create policy ... to bp_system using (true)`); `bp_system` is `NOBYPASSRLS`, so it is also bound by RLS and gets only the table grants its jobs need.

Options weighed:

| Option | Escalation by SQL injection or a stray statement on the user path | Cost |
|---|---|---|
| (a) Policy branch on a transaction-local setting, `app.system = 'on'` | **Yes, one statement:** `select set_config('app.system','on',true)` as `bp_app` makes every tenant table readable. | No second connection. |
| (b) `SET LOCAL ROLE bp_system` from the `bp_app` login | **Yes:** it needs `bp_app` to be a member of `bp_system`, so any session of `bp_app` can run `SET ROLE bp_system`. Same hole as (a), one level down. | No second pool, but membership is the hole. |
| (c) **Separate login `bp_system`, separate pool (chosen)** | **No:** a connection made with the `bp_app` password cannot become `bp_system`. The attacker needs the other credential. | A second pool. Cap it small (suggest `max` 3 to 5, a constant in `src/config/constants.ts`) so the sum stays far below a small managed Postgres connection limit (ADR-041 uses `max` 10). One more secret to store. |

**Threat model.** Assets: every tenant's rows. Attacker: a user (or a forged request) who can make the user-path code run a SQL statement it did not intend (SQL injection, a vulnerable dependency running queries in a user transaction). With (a) or (b) that attacker is one statement away from every tenant. With (c) they are limited to what the forged identity allows (below). What (c) does **not** protect against: code execution in the web process (it holds both URLs), a leaked `DATABASE_SYSTEM_URL`, or anyone holding the owner credentials. `app.user_id` is also forgeable by the same attacker (`set_config('app.user_id', <victim>, true)`): RLS here defends against missing filters and cross-tenant object references (IDOR), not against arbitrary SQL. node-postgres sends parameterised queries through the extended protocol, which allows one statement per query, and the repositories use bound parameters; the policies are the second layer, not the first.

**Hosting and pool (ADR-041, Render).** Render Postgres accepts additional roles and logins and their passwords are set out of band (the pattern of `0004`: roles created `NOLOGIN` in a migration, an operator runs `ALTER ROLE ... LOGIN PASSWORD`). Two pools from one Node process are normal. Whether Render puts a pooler in front of the database in the chosen plan is **not verified**; section 3.6 shows the design is correct under transaction pooling anyway.

**Interface (not built in this PR; the next PR implements it, because it needs the role).** The system handle is a different `Database`, from `getSystemDatabase(process.env.DATABASE_SYSTEM_URL)`.

```ts
export function withSystem<T>(systemDb: Database, fn: (tx: Tx) => Promise<T>): Promise<T>;
// Opens a transaction and first runs `select current_user`; throws unless it is 'bp_system'. So passing the user
// pool by mistake fails loudly instead of silently running as the user.
```

`withSystem` writes nothing to `app.*`. The audit row's `actor_kind` stays `system`/`webhook`/`user` as today.

### 3.3 Anonymous requests

No `withTenant`, so `app.user_id` is null (or `''` after an earlier transaction-local set on the same connection; Postgres keeps the name defined). Every policy reads the identity through a helper that maps both to null, and `x = null` is never true, so anonymous gets **no rows from any tenant table by default**. Public reads are explicit policies for **published rows only**, not views (a view runs as its owner and would bypass RLS unless `security_invoker` is set): `offers` where `status = 'live'` (and the `startups` row of a live offer), and `receipts` where `is_public`. Everything else public (link pages `/try/[code]`, the pixel, the invite page by token) goes through the system path, because the credential there is a token, not a session.

### 3.4 Helper functions (next PR)

Created by the migration, owned by the migration owner, `SECURITY DEFINER`, `STABLE`, `SET search_path = pg_catalog, public`, `EXECUTE` granted to `bp_app` only:

- `app_user_id() returns uuid` = `nullif(current_setting('app.user_id', true), '')::uuid`.
- `app_startup_id() returns uuid` = the id of the startup owned by `app_user_id()` (one per owner, `startups_one_per_owner`).
- `app_creator_id() returns uuid` = the id of the creator whose `user_id` is `app_user_id()`.

Policies call them as `(select app_startup_id())` so Postgres evaluates them once per statement (an InitPlan), and the lookup bypasses RLS on `startups` and `creators`, so no policy recurses into another. They are read-only and return only the caller's own ids.

### 3.5 FORCE ROW LEVEL SECURITY

**Decision: do not `FORCE` in V1.** The owner role runs migrations and seeds test data, and the `SECURITY DEFINER` helpers rely on the owner bypassing RLS; `FORCE` would break both and make the helpers recurse. The runtime login is `bp_app` (not the owner), so policies bind it. Controls instead: (1) a catalog test that every table in section 4 has `relrowsecurity = true` and the expected policies; (2) a test that `bp_app` is not an owner, not a superuser and `NOBYPASSRLS`; (3) `DATABASE_URL` must be the `bp_app` login in every deployment (on Render the default user is the owner; the runbook must say so). Owner credentials stay out of the running service (`DATABASE_MIGRATION_URL`, `0004`).

### 3.6 Pool constraints (ADR-041)

- **No session-level state.** `is_local = true` only. `set_config(..., false)`, `SET app.x` and `SET SESSION` are forbidden; `src/db/tenant.static.test.ts` fails the build if any non-test source or migration uses them. There is one allowed exception today, an expected-failure test in `src/server/applications/repository.db.test.ts` (the OQ-49 marker); the policy PR rewrites it to use `withTenant` and removes the exception.
- **A reused connection carries no previous user.** Proved on real Postgres with a pool of `max` 1 (same `pg_backend_pid` before and after): after COMMIT, after a callback that throws, and after a failed statement, `current_setting('app.user_id', true)` is null or `''`; user B on a connection last used by user A sees only B; 20 parallel calls never see each other's value.
- **Pooler mode.** A transaction-local setting is correct under PgBouncer transaction mode, because it never outlives the transaction; what breaks transaction mode is session state, which this design never uses (no `SET`, no `LISTEN`, no session advisory locks in this path, drizzle's node-postgres driver creates no named prepared statements unless `.prepare()` is called, which the code does not do). So the OQ-48 concern in ADR-041 ("`SET LOCAL` breaks under a transaction pooler") is wrong for `set_config(..., true)` and this ADR corrects it. Not verified on Render itself, because the hosting is not provisioned.
- **Existing pool code** (`src/db/connect.ts`): no `connect` hook, no `search_path`, no `SET`; `statement_timeout` is a connection startup option (identical for every user). Nothing to change.
- **Cost.** One extra statement (`set_config`) per request transaction, so budget one extra round trip (plus BEGIN and COMMIT, which a transaction needs anyway). A request that never touches a tenant table need not call `withTenant`.

## 4. Policy set per table

Notation: **U** = `app_user_id()`, **S** = `app_startup_id()` (caller's startup), **C** = `app_creator_id()` (caller's creator). "party" = visible through a visible `deals` row (founder side `startup_id = S`, creator side `creator_id = C`). "anyone" = includes anonymous. Each cell is one policy; a command with no policy is denied to `bp_app`. **System** = `bp_system` has a `using (true)` / `with check (true)` policy on the command, limited by its table grants. Columns are from `src/db/schema`; nothing is invented. This table is the proposal each group PR implements and re-verifies against the code that exists then.

| Table | select | insert | update | delete | Join? |
|---|---|---|---|---|---|
| `users` | `id = U` | system (Auth.js adapter) | `id = U` | none | no |
| `accounts`, `sessions`, `verification_tokens` | system only | system only | system only | system only | no |
| `startups` | `owner_user_id = U`; anyone if the startup has a live offer; party (has a visible deal) | `owner_user_id = U` | `owner_user_id = U` | none | yes (offers, deals) |
| `pixel_sites` | `startup_id = S` | `startup_id = S` | `startup_id = S` | `startup_id = S` | no |
| `creators` | `user_id = U`; founder with a visible application or deal for that creator | `user_id = U` | `user_id = U` | none | yes (applications, deals) |
| `social_accounts` | `creator_id = C`; founder who can see that creator | `creator_id = C` | `creator_id = C` | `creator_id = C` | yes (creators) |
| `offers` | `startup_id = S`; anyone if `status = 'live'`; party (a visible deal on the offer) | `startup_id = S` | `startup_id = S` | `startup_id = S and status = 'draft'` | yes (deals) |
| `offer_payments` | offer owned by S | offer owned by S | system (Polar webhook) | none | yes (offers) |
| `deal_invites` | `startup_id = S` | `startup_id = S and created_by_user_id = U` | `startup_id = S` (resend, revoke); accept and decline: system | none | no |
| `invite_suppressions` | system only | system only | none | none | no |
| `passes` | `startup_id = S` | `startup_id = S` (pending purchase) | system (webhooks, expiry, operator grant) | none | no |
| `applications` | `creator_id = C`; founder of the offer | `creator_id = C` and the offer is visible (live) | `creator_id = C` (withdraw); founder of the offer (decide) | none | yes (offers) |
| `deals` | `startup_id = S or creator_id = C` | `startup_id = S` (from an application); from an invite: system | party | none | no |
| `deliverables` | party | founder side | party | none | yes (deals) |
| `deliverable_posts` | party | creator side | system (live checks) | none | yes (deliverables, deals) |
| `deadline_extensions` | party | creator side | founder side | none | yes (deliverables, deals) |
| `deal_feedback` | party | party, own `from_role` | none | none | yes (deals) |
| `settlements` | party | system (tick statement run) | none (append-only grant) | none | yes (deals) |
| `payment_confirmations` | party | party, `actor_user_id = U` | none (append-only grant) | none | yes (settlements, deals) |
| `receipts` | party; anyone if `is_public` | party (issued on acknowledge) | party (only the four granted columns) | none | yes (deals) |
| `bonus_unlocks` | party | system | system | none | yes (deals) |
| `purchases` | `startup_id = S`; creator side of the deal | system (Stripe sync, ingest) | system | none | yes (deals) |
| `stripe_connections` | `startup_id = S` | `startup_id = S` | `startup_id = S` | `startup_id = S` | no |
| `tracking_links` | party | founder side | founder side (revoke) | none | yes (deliverables, deals) |
| `click_events` | party via link | system (link page, anonymous) | none | none | yes (links, deliverables, deals) |
| `conversion_events` | `startup_id = S` | system (ingest) | none | none | no |
| `metric_snapshots` | party via post | creator side | none | none | yes (posts, deliverables, deals) |
| `evidence_uploads` | party via deliverable | creator side, `uploader_user_id = U` | none | none | yes (deliverables, deals) |
| `notifications_outbox` | system only | any signed-in user (`U is not null`), no read-back | system | system | no |
| `reports` | `reporter_user_id = U` | `reporter_user_id = U` | system (operator) | none | no |
| `idempotency_keys` | `user_id = U` | `user_id = U` | `user_id = U` | `user_id = U` | no |
| `alert_subscriptions`, `claim_tokens`, `webhook_events`, `reliability_events`, `integrity_flags` | system only | system only | system only | system only | no |
| `audit_log`, `rate_limit_counters` | no RLS in V1: append-only grants (`0004`) and no tenant owner; the limiter runs before identity | | | | no |

Open points each group PR must settle against the real services: which side may update `deliverables` and `deliverable_posts` columns (RLS scopes the party; column-level rules stay in the state functions, `AGENTS.md` section 4.5); whether the public board needs `filled` offers (this table says `live` only, matching `src/server/offers/repository.drizzle.ts`); the signed-in-but-no-deal reads that today use joins in services.

## 5. Order, PRs and the migration number

1. **This PR (built):** the wrapper, its tests, this ADR. No migration.
2. **PR 2:** migration `0011` (renumbered if Backend 1 lands a lower number first; check `drizzle/` on `main` and open PRs before pushing): create `bp_system` (`NOLOGIN` in the migration, a login set out of band), its grants, the three helper functions, RLS and policies for `deal_invites`, `passes`, `deals` (the three Codex named), `withSystem` and `getSystemDatabase`, the `DATABASE_SYSTEM_URL` setting in `.env.example` and `src/config/env.ts`, the catalog and cross-tenant tests, and the `EXPLAIN` note for `deals`.
3. **Then one PR per group**, each with its own migration: (a) `startups`, `offers`, `creators`, `social_accounts`, `pixel_sites`, `applications`; (b) the deal children (`deliverables` ... `bonus_unlocks`, `purchases`, `payment_confirmations`, `settlements`, `receipts`); (c) tracking and evidence (`tracking_links`, `click_events`, `conversion_events`, `metric_snapshots`, `evidence_uploads`); (d) the rest (`users`, Auth.js tables, `notifications_outbox`, `reports`, `stripe_connections`, `offer_payments`, `idempotency_keys`, system-only tables).
4. Each service moves to `withTenant` (or `withSystem`) in the same PR that enables RLS on its tables, because a table with RLS and no identity returns nothing.

Every group PR needs: the policies in a migration; a cross-tenant test **as `bp_app`** proving the database itself refuses (select, insert, update, delete, and anonymous); a catalog test (RLS enabled, policy count per command); and an `EXPLAIN (ANALYZE, BUFFERS)` on seeded realistic data (for example 1 000 startups, 20 000 offers, 50 000 deals, 200 000 deliverables) for every join policy, showing an index is used and no per-row subplan on the helper. A join policy that needs an index adds it in the same migration, for a named query (`AGENTS.md` section 7).

## 6. Consequences and risks

- *Risk, the biggest of the wave.* Every request path changes; a table with RLS and no identity returns no rows and no error. Mitigation: one table group per PR, the service switched in the same PR, cross-tenant tests as `bp_app`.
- *Risk.* The session lookup, Auth.js and the token pages run before identity: they must use the system path. Until then a policy PR that enables RLS on `users` would lock sign-in. That is why section 4 puts `users` and the Auth.js tables in the last group.
- *Risk.* A leaked `DATABASE_SYSTEM_URL` is a cross-tenant credential. Store it only in the host's secret store, not in the repository or logs.
- *Risk.* A second pool adds connections. Keep `max` small.
- The OQ-49 expected-failure test in `src/server/applications/repository.db.test.ts` becomes a real passing test in group (a).

## 7. Built regardless of the decision

`src/server/cross-tenant.db.test.ts` (real Postgres, as `bp_app`) tests the application-layer checks: founder A cannot list, create on, resend or revoke founder B's invitations, cannot read B's pass, cannot read or confirm B's deal. These do **not** show database-level isolation, which does not exist yet.

## 8. Decision record

Founder: RLS is not waived (ruling 4, 7 December 2026). Architect: approve the table list and the policy shape in section 4 and the `bp_system` mechanism in 3.2 (a second login and a second connection string). OQ-49 stays open until the first policy PR merges.
