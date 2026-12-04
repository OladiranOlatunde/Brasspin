# ADR-003: Every mutation is a REST endpoint under `/api/v1`

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R2, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R2 (OQ-05): every mutation is a REST endpoint under /api/v1. No server actions for mutations." |
| **Resolves** | OQ-05. Settles the server-action bullet of OQ-31 |
| **Changes PRD text?** | No. This follows PRD §10.6. FES-001 ER-07, ER-14 and §10.1 now disagree and need the founder's amendment. |

## 1. Context

*Requirement.* PRD §10.6 makes every mutation a REST endpoint under `/api/v1`, with `Idempotency-Key`, a same-origin check plus the Auth.js CSRF token, the error envelope, `409 state_conflict` with `details.allowed`, and cursor pagination. FES-001 ER-07, ER-14 and §10.1 made mutations server actions returning `Result<T>`. `AGENTS.md` §12 lists budgets for both "API p95" and "server actions p95".

*Existing implementation (verified).* `src/app/api/v1/offers/**` and `src/app/api/v1/auth/[...nextauth]/route.ts` already follow the REST rule.

## 2. Decision

*Approved decision.*

1. Every mutation is a route handler under `src/app/api/v1/`. No server action performs a mutation.
2. The PRD §10.6.1 conventions apply to all of them: JSON, same-origin plus CSRF token, `Idempotency-Key` (made required for some endpoints by ADR-016), error envelope, `409 state_conflict`, `429 rate_limited`.
3. Every handler calls `can(user, action, resource)` and validates its body with the shared Zod schema in `src/schemas/`.
4. Client forms submit with `fetch` through a TanStack Query mutation. A `flows/*` module exposes a Zod schema, a step config, and a client `Flow` component. It does not expose a server action.
5. Reads are not covered. Server components still read data directly (FES ER-13).

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Server actions for browser mutations, REST only for webhooks, cron and ingest (FES ER-14) | Idempotency, CSRF, `409` and pagination are defined only for REST. Two channels would need two sets of authorization and E2E tests |
| Both channels | Same objection, and two places to call `can()` |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: one channel means one place for `can()`, idempotency and error shapes, and one target for authorization tests.

## 5. Consequences

- Backend owns every `/api/v1` handler (LANES: `src/app/api`). Frontend cannot edit them. Each flow needs its endpoint contract before the UI can submit.
- `AGENTS.md` §12 budget "server actions p95 ≤ 500 ms" no longer applies; the API budget (p95 ≤ 300 ms) covers these paths. Founder amends.
- FES ER-07 and ER-14, and §10.1, need amendment. The FES mock layer (`mock-offer-api.ts` on main) is already fetch-shaped.
- Any presigned-upload call is also a mutation and lives under `/api/v1` (PRD `POST /deliverables/{id}/evidence/presign`). FES `/api/upload/sign` is superseded for the route shape. Kinds and limits remain OQ-06.

## 6. Risks

| Risk | Note |
|---|---|
| Client round trip adds latency versus a server action | Within the 300 ms API budget. Measure before optimising |
| Frontend waits on Backend for each endpoint | Contract-first, with MSW mocks (allowlisted) |

## 7. Not decided by this ruling

Read literally, "every mutation" includes `POST /api/webhooks/polar`, `POST /api/cron/tick` and `POST /api/track/event`. PRD §10.6.2 places those outside `/api/v1`. They are machine endpoints with their own signature or bearer checks, and `p.js` and the Polar webhook URL are public contracts. **This ADR does not move them.** Question for the founder: should they move under `/api/v1` (a PRD §10.6.2 change) or stay as the PRD lists them? OQ-09 stays open for these paths.

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R2) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
