# ADR-026: CSRF: SameSite=Lax cookies plus an Origin and Sec-Fetch-Site check on every mutating request

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R25, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R25: CSRF is handled with SameSite=Lax cookies plus an Origin and Sec-Fetch-Site check on every mutating request. This replaces the per-request token in the PRD." |
| **Resolves** | QA finding F-07 (PR #38): the PRD's CSRF token is not implemented |
| **Changes PRD text?** | **Yes.** PRD §10.6.1 (line 2907) is replaced (change control approved in R31). Note: the existing ADR-014 log row mentions a PRD rule also called "R25"; that is a different reference. |

## 1. Context

*Requirement.* PRD §10.6.1: "all state-changing requests require a same-origin check plus the Auth.js CSRF token"; session cookie `SameSite=Lax`. *Existing implementation.* No per-request token check exists on the offers API (QA F-07).

## 2. Decision

*Approved decision.* Every mutating request (POST, PUT, PATCH, DELETE) must pass an `Origin` check and a `Sec-Fetch-Site` check, on top of `SameSite=Lax` session cookies. The per-request CSRF token requirement in the PRD is dropped.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Implement the per-request token | more moving parts, and Auth.js's token covers only its own routes. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Backend adds one shared check to the `/api/v1` mutation path; QA tests cross-site and missing-header cases.
- Requests with no `Origin` and no `Sec-Fetch-Site` (non-browser clients) are not covered by the ruling (open: OQ-60).
- Webhooks, cron and ingest are signed, not cookie-based; whether they are exempt needs stating (OQ-60).

## 6. Risks

Old browsers that send neither header. Mitigation: decide the fallback in OQ-60.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R25) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
