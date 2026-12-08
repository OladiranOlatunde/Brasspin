# ADR-042: Row-level security on the tenant tables (OQ-49): decision needed

| | |
|---|---|
| **Status** | **Proposed.** Not approved by the founder. Nothing in this ADR is built. |
| **Date** | 7 December 2026 |
| **Author** | Backend Engineer |
| **Resolves** | OQ-49 (per-table RLS policy set); Codex review findings on #124 (`deal_invites`) and #126 (`passes`) |
| **Changes PRD text?** | No. PRD 10.10 names RLS for four tables only; `AGENTS.md` section 7 asks for a policy set on every tenant-owned table. |

## 1. Context

*Fact.* No migration enables row-level security and no table has a policy (`grep` of `drizzle/*.sql`). The runtime role `bp_app` has table-level grants only (ADR-016). Tenant isolation today is **application-layer**: each service looks up the caller's startup or creator and answers `not_found` for anything that is not theirs. `AGENTS.md` section 7 asks for a reviewed policy set per tenant-owned table and a cross-tenant test.

*Fact.* The tables that hold tenant data (from `src/db/schema`): `startups`, `offers`, `deal_invites`, `applications`, `deals`, `deliverables`, `deliverable_posts`, `deadline_extensions`, `deal_feedback`, `settlements`, `payment_confirmations`, `purchases`, `bonus_unlocks`, `stripe_connections`, `passes`, `creators`, `social_accounts`, `pixel_sites`, `tracking_links`, `click_events`, `conversion_events`, `metric_snapshots`, `evidence_uploads`, `receipts`, `notifications_outbox`. Server-only tables with no tenant owner (`audit_log`, `rate_limit_counters`, `idempotency_keys`, `webhook_events`) would stay under role grants.

## 2. The two options

**A. Application-layer checks only (today).** Every query already filters by the caller. Cheapest; nothing to migrate. A bug in one query, or a new route that forgets the filter, leaks across tenants with nothing underneath to stop it.

**B. RLS on the tenant tables as defence in depth.** Policies use a per-request setting, `current_setting('app.user_id')`, set with `SET LOCAL` inside the request's transaction. Costs:
- Every request that touches a tenant table must run in a transaction that first sets the setting. With the pg pool (ADR-041) that is `db.transaction(async tx => { await tx.execute(set_config(...)); ... })` or a thin wrapper; a pooler in transaction mode is fine, in session mode is not (OQ-48).
- Webhooks, the tick and the operator route act for nobody: they need a separate role or policy path (`system`), which is itself a new trust boundary to review.
- A policy per table and per command (select, insert, update, delete), about 25 tables, each with its own test. Policies that join (a deal is visible to its founder and its creator) cost query time: needs `EXPLAIN` on realistic data.

## 3. Recommendation (not a decision)

*Proposal.* **Waive RLS for the soft launch and schedule the RLS migration straight after.** Reasons: the application-layer checks exist and are now covered by cross-tenant tests (below); the soft launch is small and invite-only; RLS touches every request path, which is a larger risk to the launch than the exposure it closes for a founder-invited cohort. The waiver must be written by the founder, with the date by which RLS lands (suggested: before the board or applications flags are turned on, since those widen who can read what).

If the founder instead wants RLS before launch, the order is: the `app.user_id` setter and the `system` path; `deal_invites`, `passes`, `deals` (the three Codex named); then the rest, one PR per group, each with its cross-tenant test.

## 4. Built regardless of the decision

`src/server/cross-tenant.db.test.ts` (real Postgres, as `bp_app`): founder A cannot list, create on, resend or revoke founder B's invitations; cannot read B's pass or find it in A's list; cannot read or confirm B's deal; and B's rows are unchanged afterward. These test the application-layer checks. They do **not** show database-level isolation, which does not exist.

## 5. Decision needed

Founder: waive for soft launch with a date (recommended), or require RLS first. Architect: approve the table list and the policy shape. Until then OQ-49 stays open.
