# Founder rulings of 7 December 2026 (B9, RLS, driver, accessibility, legal inputs)

Recorded by the Architect from the founder's messages of 7 December 2026. Status: **founder rulings** (the founder said "approved" and "execute now"). Where a line says *Architect default*, it is my default, logged for the founder to overrule.

## B9 money decisions (recommendations approved as written)

1. **Receipt on silence: no.** A deal that reaches `completed_unacknowledged` by timeout gets no signed receipt. Receipts are issued on acknowledgement and on dispute resolution (PRD §10.5.3, R9, R26). The creator gets an in-app and email nudge before the window closes. *Proposal needing PRD change control, not built yet:* let the creator acknowledge late and receive the receipt then. Architect files the change-control request.
2. **No correction of a mark-paid.** A wrong amount is handled by the creator disputing (`wrong_amount`). To prevent typos, the mark-paid screen shows a review step with "Marked paid: $X. Statement total: $Y." and requires the amount typed back before submit (UI only, no state change). No summing of partial payments, no `correction` kind.
3. **Defaults logged:** `reference` is required, 1 to 100 characters, trimmed, control characters stripped, always escaped on render. Ingest body hard cap 64 KB, enforced while reading the raw body, before the HMAC check. Ingest rate 600 per minute per startup; a 429 carries `Retry-After`; the dropped count is visible to the founder. All named constants in `src/config/constants.ts`.

## Other rulings

4. **RLS: not waived (ADR-042).** Row-level security is built before launch, not deferred. (The founder's words: "Not waived. Execute them now." The same message approves the other two items "as recommended"; I read "not waived" as overriding my earlier recommendation to waive. Founder: correct me if that is wrong.)
5. **ADR-041 approved:** `pg` pool, Node.js middleware.
6. **`@axe-core/playwright` approved** as a dev dependency. Backend adds it (only Backend edits `package.json`); pinned to an exact version at least two weeks old.
7. **Scope: everything is built.** Event ingest, reminders and overdue, conversion-based pay, public invite page, pricing, accessibility, ops, statements, mark-paid, disputes, receipts. No feature is cut or deferred (4 Dec ruling stands).

## Facts for the legal drafts and copy

8. Nobody has paid and nobody has been promised a free listing or a badge. Recorded as "no existing customers as of 7 December 2026".
9. Legal entity: **Brasspin**. Address: none. Tax handling: none stated. Support email: **hello@Brasspin.co**.
10. **No counsel will be involved** (founder decision). Legal pages are adapted from Basecamp's open-source policies (repository `basecamp/policies`; the 2018 announcement says Creative Commons; the repository's LICENSE file was **not** read by me, so Content must verify the license and attribute). Content drafts, the founder reviews and approves.
11. **Disputes are handled by email.** Dispute notices and any escalation go to hello@Brasspin.co. The PRD still decides who resolves: the creator or the founder (`disputed` exits), and Brasspin does not arbitrate or hold money. I read "by email" as the notification and support channel, not a platform ruling on money. Founder: correct me if you meant Brasspin decides disputes; that would be a PRD change.

## Architect defaults (overrule if you disagree)

12. The word "best" stays banned. The line "Views are counted on your best deliverable only" is reworded by Content or Frontend.
13. Latency budget for k6 on staging: p95 ≤ 300 ms for the invite lookup and statement read at 20 requests per second. The PRD sets none. Logged as a default.
14. The invite flow gets an endpoint that emails a sign-in link to the invited address only, rate limited, always answering 202 so it reveals nothing.
15. Merge order for the pricing overlap: #138 first (green), then #144 merges `main` and resolves. Neither is closed.
16. #139 and #142 are re-opened as fresh single-commit PRs from `main` (no force-push, no `.gitleaksignore` entry), and the old PRs are closed.

## Risks I am putting on record

- No counsel, no address and no tax handling before taking real money: this is the founder's decision. Whether Polar acts as merchant of record, and therefore handles sales tax, is **not verified**.
- RLS before launch touches every request path; it is the biggest schedule risk in this wave.
