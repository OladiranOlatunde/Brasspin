# ADR-016: Postgres sign-in rate limit, append-only database role, required Idempotency-Key

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R15, 3 December 2026. Table and role designs below are Architect proposals within the ruling. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R15: sign-in rate limiting uses a Postgres counter. Append-only tables are enforced by an application database role with no UPDATE or DELETE. Publish and payment-adjacent POSTs require an Idempotency-Key." |
| **Resolves** | OQ-43, in part (the sign-in counter and the idempotency requirement; not the idempotency store) |
| **Changes PRD text?** | Not on the founder's list. §10.6.1 says endpoints "accept" `Idempotency-Key`; R15 makes it required for some. §11.3 names no limiter store. Recommend including the first in change control. |

## 1. Context

*Requirement.* PRD §11.3: sign-in link 5 per hour per email and 20 per hour per IP; no cache or Redis is on the allowlist, so no store exists (OQ-43). PRD §10.4.2 footer and `data-model.md` §9: revoke `UPDATE` and `DELETE` from the application role on `audit_log`, `settlements`, `payment_confirmations`, `receipts` (four columns excepted), `click_events`, `conversion_events`. PRD §10.6.1: `POST` endpoints that create things accept `Idempotency-Key`; replays within 24 hours return the original result.

*Existing implementation (verified).* `drizzle/` has no role or grant statements. `src/server/offers/{handlers,service}.ts` and `offer-input.ts` contain no `Idempotency-Key` handling.

## 2. Decision

### 2.1 Sign-in rate limit: a Postgres counter

*Approved decision.* The sign-in limiter stores its counts in Postgres. No new service.

*Proposal (shape, for Backend to confirm at the schema PR).* Table `rate_limit_counters`:

| Column | Type | Notes |
|---|---|---|
| `key` | text, NN | Keyed hash of scope and value, for example HMAC(server secret, `signin_email:` + lower-cased email). Raw email and IP are not stored |
| `window_start` | timestamptz, NN | Start of the hour |
| `count` | integer, NN, default 0, CHECK >= 0 | |
| PK | `(key, window_start)` | |

Increment with one atomic `insert ... on conflict (key, window_start) do update set count = rate_limit_counters.count + 1 returning count`. Over the limit returns `429 rate_limited` with `Retry-After`, before any email is sent. The limits come from config. No C-xx exists for them yet; PRD §11.3 supplies the values 5 and 20. Rows older than the window are purged, either opportunistically on write or by a tick step. A new tick step is a PRD §10.11 change.

This table is **not** append-only: the application role needs `UPDATE` and `DELETE` on it.

### 2.2 Append-only enforced by a database role

*Approved decision.* The application connects as a role with no `UPDATE` or `DELETE` on the append-only tables.

*Proposal (design).*

- Two roles. **Owner** runs migrations and owns all objects; it is not used at runtime. **App** is the runtime role: not an owner, not a superuser, no `BYPASSRLS`, no `CREATE`.
- On the six tables: `GRANT SELECT, INSERT` to App. `REVOKE UPDATE, DELETE, TRUNCATE`. Grant `USAGE` on the sequences for `audit_log`, `click_events` and `conversion_events`.
- `receipts`: column-level `GRANT UPDATE (is_public, allow_search_engines, show_spend, voided_at)`.
- Grants are explicit per table, not `ALTER DEFAULT PRIVILEGES`, so a new table is never writable by accident.
- Migrations use a separate connection string. Backend names it in `src/config/env.ts`.
- Retention purges and account deletion need `DELETE` on these tables (7-year and 24-month rules). They need a third, privileged path that does not exist yet (OQ-42).

### 2.3 Idempotency-Key required on publish and payment-adjacent POSTs

*Approved decision.* These requests are rejected without the header.

*Proposal (which endpoints, for confirmation).* In scope: `POST /offers/{id}/publish`; `POST /deals/{id}/statement/mark-paid`, `/acknowledge`, `/dispute` and `/revise`; and the dispute-resolution endpoints once ADR-010 is confirmed. Not included, so the PRD's optional header stays: `POST /applications/{id}/accept` and `POST /deals/{id}/rebook`. They freeze terms and create deals. Founder to say whether they count as payment-adjacent.

*Proposal (behaviour).* A missing key returns `422 validation_error` with `details: [{ "field": "Idempotency-Key", "rule": "required" }]`. A replay within 24 hours returns the original response (PRD). The same key with a different body is not defined by the PRD or the ruling; recommend `422 validation_error`. Webhooks keep their own idempotency through `unique (provider, event_id)`.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Redis or an edge limiter for sign-in | Not on the allowlist; needs an ADR |
| Triggers that raise on UPDATE and DELETE | Weaker than a role; the owner role can drop them |
| Rely on application code only | Does not stop a SQL injection or a bug in the app role |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: each choice uses what the stack already has and moves a rule from convention into the database.

## 5. Consequences

- Backend owns `drizzle/` migrations for the table, roles and grants. QA owns the tests below.
- *Tests (requirement of this ADR).* PostgreSQL-backed, no mocks: as App, `UPDATE`, `DELETE` and `TRUNCATE` on each of the six tables fail with SQLSTATE 42501; `UPDATE` of the four `receipts` columns succeeds and of any other column fails; App owns no table and lacks `BYPASSRLS`; a missing `Idempotency-Key` on each in-scope endpoint returns 422; a replay returns the first response; the 6th sign-in request for one email in an hour returns 429.
- **Limit of the control.** It stops the application role from rewriting trust data. It does not stop someone holding the owner credentials or the database host. Do not describe the records as unalterable.

## 6. Risks

| Risk | Note |
|---|---|
| Pooled connections and `SET LOCAL app.user_id` (OQ-48) | Role is per connection string; confirm with the Neon pooler |
| The same Postgres counter on the pixel ingest path | The ruling covers sign-in only. `POST /api/track/event` has a p95 ≤ 200 ms budget; measure before adopting a counter there |
| Counter row churn | Purge, as above |

## 7. Not decided by this ruling

- Rate-limit stores for applications (20 per day per user), public pages (120 per minute per IP), uploads and ingest (C-30).
- The `Idempotency-Key` store. PRD §10.6.1 needs 24-hour replay storage and no table is defined. **Recommendation:** a Postgres table `idempotency_keys` with `user_id`, `key`, a hash of the request, the stored response and `created_at`, unique on `(user_id, key)`. Not added to `data-model.md` until the founder confirms. OQ-43 stays open for it.

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R15) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
