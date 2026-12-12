# API docs for the statement and payment handshake, and GET statement before issue

**Lane:** backend 1 · **Date:** 2026-12-08 · **Branch:** backend/b1-api-docs-statement-get · **Original base:** origin/main (b22e0de). Merged main at bfe171e on 12 December and retained both API rows in the status table. Not stacked on #175 to #178.

## What changed and why
Founder order: publish API docs for the endpoints on main, answer Frontend's acknowledge question, and make the statement GET return `versions: []` before a statement exists.

- **Docs (`docs/api/`, new; there was no `docs/api/` before):** `README.md` (shared conventions, rate limits, the acknowledge answer with PRD citations, gaps), `statement.md`, `mark-paid.md`, `acknowledge.md`, `dispute.md`, and `receipt.md` marked **pending #178** (shape read from `origin/backend/b1-receipts`; no code from it used).
- **Acknowledge answer:** `POST /deals/{id}/acknowledge` is the only creator acknowledge and is what "I received it" calls. The PRD has no separate pre-payment statement-acknowledge endpoint or state; the "Acknowledge statement" button in `src/components/statements/statement-view.tsx` has no endpoint (gap, not built). Citations are in `docs/api/README.md`.
- **Code:** the GET route did **not** exist on main (only `statement/mark-paid`), so it was built, smallest layering: `src/app/api/v1/deals/[dealId]/statement/route.ts`; `src/server/statement-read/{repository,repository.drizzle,service,handlers,runtime}.ts`; pure `src/server/domain/statement-view.ts`. Parties only; non-party, unknown and malformed ids give one 404 body; `Cache-Control: private, no-store`; no rate limit (authenticated GETs have none); reads `deals`, `creators`, `startups`, `settlements` only (never `payment_confirmations`, never emails).
- `docs/STATUS.md`: one row added. No migration, no dependency, no change to any existing source file.

## Tests
`src/server/domain/statement-view.test.ts` (pure), `src/server/statement-read/handlers.test.ts` (empty list, order, no-store, uniform 404, 401), `src/server/statement-read/repository.db.test.ts` (real Postgres as bp_app: empty before issue, v1 after the statement run, v1 and v2 ordered, cross-tenant 404, no reference or email). Exact counts are in the PR description.

## Decisions and remaining checks on 12 December

- Architect direction pending founder override keeps the built paths and the statement version list without `inputs` or `payment`. Acknowledge means the creator received payment. There is no pre-payment acknowledgement.
- The acknowledge response is `{deal_id, status}`. Clients can fetch the receipt separately once #178 lands.
- `receipt.md` must be re-checked when #178 merges.
- The statement GET reads with the plain `db` like the other services; it should move to `withTenant` with them (ADR-042).

## Next steps
This PR follows #182 in the founder’s merge order. Frontend can wire the statement screen to `GET /deals/{id}/statement` and the handshake buttons to `/acknowledge` and `/dispute`.
