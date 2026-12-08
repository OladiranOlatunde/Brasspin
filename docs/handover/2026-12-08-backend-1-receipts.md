# Receipts (slice 8)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend/b1-receipts · **Base:** origin/main (551ff07)

## What changed and why
Slice 8 of `docs/agents/tasks/2026-12-07-wave2/backend-1.md` (PRD 10.5.3, US-12; founder ruling 1: no receipt on silence).

- A receipt is written in the same SQL statement that moves the deal: on creator acknowledgement (`paid_marked` to `completed`) and when the creator resolves a dispute (`disputed` to `completed`). None on the 7-day silence, on a dispute, or when the founder resolves a dispute.
- Pure builder and views: `src/server/domain/receipt.ts` (payload without reference, email or handle; party view; public view driven by `is_public`, `show_spend`, `allow_search_engines`).
- Writers extended additively: `src/server/acknowledgement/{repository,repository.drizzle,service}.ts`, `src/server/deals/{repository,repository.drizzle,service}.ts`. Shared SQL in `src/server/receipts/sql.ts`.
- Read path `GET /api/v1/deals/{dealId}/receipt` (parties only, no-store, uniform 404): `src/server/receipts/{repository,repository.drizzle,service,handlers,runtime}.ts`, route `src/app/api/v1/deals/[dealId]/receipt/route.ts`.
- No migration (the `receipts` table, unique `deal_id` and grants exist). No new dependency. Defaults logged in `docs/architecture/open-questions.md` (section "Receipts defaults").

## Tests
`src/server/domain/receipt.test.ts` (pure, with fast-check properties), `src/server/receipts/handlers.test.ts`, `src/server/receipts/receipts.db.test.ts` (real Postgres as bp_app: ack, creator-resolves, none after silence/dispute/founder-resolves, one receipt under the ack-vs-tick race over 25 deals, stale-statement guard, unique key, read path). Existing ack/deals tests updated for the new `receipt` field and the receipt now existing after acknowledge. Exact counts are in the PR description.

## Open issues and decisions needed
- PRD 10.5.3/R9/R26 still say the founder-resolves exit writes a receipt; the ruling says no. PRD change control needed.
- Not built: public `/r/[id]` route and page, `PATCH /receipts/{id}/visibility`, the HTTP route for resolving a dispute, E-19 outbox row, `receipt_id` in the acknowledge response, a rate limit on the receipt GET.
- Late acknowledge-with-receipt (ruling 1 proposal) is not built.

## Next steps
Frontend `/r/[id]` should call `publicReceiptView`; a visibility PATCH route should update only the three flags (the grants already allow only those columns).
