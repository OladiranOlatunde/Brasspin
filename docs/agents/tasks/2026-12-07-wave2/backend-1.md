# Backend 1: the money chain (critical path)

Founder rulings 1 to 3 and 11 apply. Specs: PRD §10.5.3, §10.6, §10.7, US-11, `docs/architecture/review-b9-money-decisions.md`. Run subagents per slice. Pure logic first, with property tests, then repositories, then routes.

## Do first (small, unblocks others)
1. **Fresh PRs for #139 and #142**, single commit each from `main`, same tree, no literal secrets (see rules 4 and 5). Close the old PRs with a comment. Wait for `checks`, `db`, `secret-scan` green and report them.
2. **Invite cap race (found by QA):** `createInvite` checks the cap on a snapshot and ranks by app-clock `created_at`. Fix with a per-offer lock inside a transaction (`pg_advisory_xact_lock` on the offer id) around check and insert. The concurrent-cap test in `src/server/invites/service.db.test.ts` must pass 20 consecutive runs; report the count. Needs #139 merged for real transactions; until then write the test and the fix on top of the pool branch only if it is merged, otherwise say so.
3. **YouTube live-check 55 s tick budget:** separate PR from `main`. Stop when the budget is spent, carry the rest to the next tick, test with a fake clock. Flip QA's pin in #141.

## B9 slices (each its own PR and subagent)
4. **Deal machine exits** in `src/server/domain/states/deal.ts`: `disputed --creator resolves--> completed`, `disputed --founder resolves--> completed_unacknowledged`; each writes an audit row. State-table tests for every edge.
5. **Statement run** (§10.7): one pure settlement function, no second implementation. 3-day founder review, `lapsed`, INV-13 terms-hash check, C-52 grace of 48 h. Property tests first. Migration only if a column is truly missing (use the migration protocol).
6. **Mark paid** `POST`: body `{method, reference, amount_cents}`. `method` in PayPal, Wise, bank, Stripe, other. `reference` required, 1 to 100 chars, trimmed, control characters stripped (ruling 3). Amount mismatch is recorded as given; no summing, no correction kind. A `payment_confirmations` row kind `founder_marked_paid`, the audit row and the deal transition in one transaction.
7. **Acknowledge and dispute:** reasons `not_received|wrong_amount|other`, note ≤ 300. Seven days after `paid_marked` goes to `completed_unacknowledged` (tick, T11), with **no receipt** (ruling 1). Dispute and escalation notices email hello@Brasspin.co and both parties through the outbox (ruling 11). Brasspin does not hold or decide money.
8. **Receipts:** issued on acknowledgement and on dispute resolution only. Payload: deal id, terms hash, settlement id and version, total cents, dates, method; no reference, email or handle unless public. Privacy tests for `is_public`, `show_spend`, `allow_search_engines`.
9. **Reminders and overdue** in the tick: reminder 7 days after the statement; overdue at 14 days writes a `payment_overdue` reliability event. Idempotent: running the tick twice sends once.
10. **Routes audit:** every new route has same-origin check, Idempotency-Key, cross-tenant test (QA reviews), rate limit.

## Acceptance for the chain
A full journey integration test on real Postgres: invite, accept, deliver, statement, mark paid, acknowledge, receipt; plus dispute and silence paths. Show the counts. Log all defaults in `docs/architecture/open-questions.md`.
