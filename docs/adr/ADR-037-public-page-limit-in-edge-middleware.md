# ADR-037: The public-page rate limit runs in the Edge middleware and fails open

| | |
|---|---|
| **Status** | **Proposed.** Not approved by the founder. |
| **Date** | 5 December 2026 |
| **Author** | Backend Engineer |
| **Resolves** | PRD 11.3 "public pages 120/min/IP"; ADR-016 section "Not built yet" |
| **Changes PRD text?** | No |
| **Amended** | 7 December 2026 by ADR-041 (proposed): the middleware now runs on the Node.js runtime with the pg pool. The rest of this ADR stands. |

## 1. Context

*Requirement.* PRD 11.3: public pages 120 per minute per IP. ADR-016 chose a Postgres fixed-window counter and rejected Redis and edge limiters.

## 2. Decision

*Proposal.* `src/middleware.ts` counts GET and HEAD requests for the public pages only (`/`, `/offers`, `/offers/{slug}`) in the existing `rate_limit_counters` table, and answers 429 with `Retry-After` over 120 in a minute.

- It uses the same table and the same key (HMAC under `RATE_LIMIT_SECRET`), derived with Web Crypto because Edge has no `node:crypto`. A test pins the two derivations to the same output.
- **Fails open.** If the counter or the secret is missing or the database is down, the page loads and the error is logged by name and code. The limit protects capacity, not data, so a down counter must not take the public pages down. State-changing and signed-in routes keep their own fail-closed checks.
- It adds no headers and never sets `no-store` or `force-dynamic`, so it does not change how a page is cached or rendered.
- Not limited: `/api/**` (own limits), `/try/**` (the click path has its own dedupe and must never be throttled by a page limit), `/sign-in`, signed-in pages, previews, static files.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| In-memory counter in the middleware | Each Edge instance has its own memory, so the limit would not hold across instances. |
| Redis or an edge store | ADR-016: not on the allowlist, needs its own ADR. |
| Limit inside each page | Forces every page to be dynamic. |

## 4. Consequences and risks

- One extra database round trip per public page view (a single `insert ... on conflict` over HTTP). On a free database plan this is the cost of the limit. If it is too much, remove the matcher entries; nothing else depends on it.
- The address is `x-vercel-forwarded-for`, then `x-forwarded-for`, then `x-real-ip`. **Assumption:** the app is behind Vercel or another proxy that overwrites `x-forwarded-for`. Where it passes through, a visitor can rotate the header and the limit is advisory only.
- Edge bundle size and the real `next build` were not checked (the build is not run in this task).

## 5. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Pending | |
| QA / Security | Pending review | |
