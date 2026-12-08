# Deal machine exits from disputed (PR pending)

**Lane:** backend · **Date:** 2026-12-07 · **Branch:** backend/b1-deal-dispute-exits · **Base:** main

## What changed and why
B9 slice 4 (PRD 10.5.3, R9, R26). The deal machine gains `resolve_dispute_creator` (`disputed` to `completed`, actor creator) and `resolve_dispute_founder` (`disputed` to `completed_unacknowledged`, actor founder). No deal-exit applier existed, so the smallest one was added: `DealRepository.resolveDispute` (one SQL statement: guarded status update plus one `audit_log` row, action `deal.resolve_dispute`) and `service.resolveDispute(userId, dealId, requestId)`, where the caller's party picks the event. No route, no receipt, no money logic (receipts are slice 8).

## Files
src/server/domain/states/deal.ts, deal.test.ts; src/server/deals/repository.ts, repository.drizzle.ts, service.ts, fake-repository.test-utils.ts, resolve-dispute.test.ts, repository.db.test.ts.

## What I ran and saw
Local Postgres 16 (own database). `pnpm lint` clean; `pnpm typecheck` clean; `pnpm test` with DATABASE_URL set: 161 files passed, 1 skipped; 6059 tests passed, 8 expected fail, 116 todo. Deal machine matrix now covers both new edges across all states and actors. Not run: `pnpm build` (forbidden), Playwright.

## Open issues and risks
The old test "no way out of a disputed deal" asserted the previous PRD gap (G-DEAL-1); it was replaced. The exits have no time guard and no receipt yet. No HTTP route is wired; the route needs same-origin, Idempotency-Key, cross-tenant test and rate limit (task item 10).

## Decisions needed
None. Default taken: the resolving party is inferred from who is calling (creator or founder).

## Next steps
Slice 8 issues the receipt on resolution; a route calls `resolveDispute`.
