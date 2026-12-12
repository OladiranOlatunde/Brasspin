# Payment handshake screens: statement, mark paid, acknowledge, dispute (PR pending)

**Lane:** frontend · **Date:** 2026-12-08 · **Branch:** frontend/payment-handshake-live · **Base:** main

## What changed and why
Replaced the sample-data StatementView, PaymentHandshake and DisputeResolution with live screens that talk to an injected client. `docs/api/` and the Backend routes do not exist yet, so the screens are built against a **proposed typed contract** (`src/components/money/contract.ts`, zod). Backend 1 must confirm or change it; the screens then need no edit beyond the contract file.

- Statement: lines, total, version history, acknowledge, revise (founder).
- Mark paid (founder, UI only): amount, method, reference, then a review step that shows exactly "Marked paid: $X. Statement total: $Y." and requires the amount typed back before submit.
- Acknowledge (creator): "I received it" or "There's a problem". Silence never produces a receipt (ruling 1): an unacknowledged completion is shown as unacknowledged.
- Dispute: reasons `not_received | wrong_amount | other`, note at most 300 characters, help line "Need help? Email hello@Brasspin.co" from one constant (`support.ts`, built from `BRAND.name`). Brasspin does not decide disputes or hold money; the founder resolves with a note.
- States: loading, empty, error, offline, permission, expired, and "changed" (409, reload with notice).
- Real routes mounted: `/{creator,founder}/deals/[dealId]/{statement,payment,dispute}`. Review aid: `/preview/money/[state]` (23 states, non-production, noindex).

## The contract Backend must confirm
All under `/api/v1/deals/{dealId}`. Every POST sends an `Idempotency-Key` and answers 200 with a fresh `StatementRead`. Errors use `{error:{code,message,details}}` (401 unauthorized, 403 forbidden, 404 not_found, 409 state_conflict, 422 validation_failed, 429 rate_limited).

- `GET /statement` returns `StatementRead`; `versions` is `[]` until a statement is issued (not a 404).
- `POST /statement/revisions {reason, adjustment_cents}`
- `POST /payment {amount_cents, method, reference}`
- `POST /acknowledge {statement_version}` (one endpoint used at the payment step; confirm that statement-level and "I received it" acknowledgement are the same action)
- `POST /dispute {reason, note}`
- `POST /dispute/resolve {note}`
- Statuses: statement_issued, paid_marked, completed, completed_unacknowledged, disputed. Receipt link uses `receipt_id`.
- Integer cents everywhere. The review step compares typed-back cents with the marked cents client-side only; the server must still validate.

## Files
New: `src/components/money/*` (contract, support, handshake-client, handshake-model, help-line, mark-paid-form, dispute-form, statement-panel, dispute-panel, handshake-screen, handshake-live, mock-handshake, money-preview, three test files), `src/app/preview/money/[state]/page.tsx`.
Changed: six deal route pages, `src/components/copy/payment-handshake.ts`, `docs/components.md`, `e2e/helpers/sample-pages.ts`.
Deleted: `statements/statement-view.tsx`, `payment-handshake/payment-handshake.tsx` and its test, `disputes/dispute-resolution.tsx`.

## What I ran and saw
- `pnpm lint`: clean. `pnpm typecheck`: clean.
- `pnpm test`: 150 files passed, 1 skipped; 5934 tests passed, 7 expected fail, 116 todo. New tests: 111 in `src/components/money` (model, client, render).
- Chromium structural audit (`auditDocument`, 44px targets at 390, horizontal overflow) on all 23 `/preview/money/*` pages at 390 and 1280: all clean. It first found a "#" link in the preview; fixed.
- Real keyboard, 390 wide: Tab order is skip link, method, reference, amount, checkbox, Review, help link. Enter on Review moves focus to the review heading and shows "Marked paid: $750.00. Statement total: $750.00."; a wrong typed-back amount stays on the review step; the right one submits and focus returns to the page heading.
- NOT RUN: axe (`@axe-core/playwright` not on main), screen readers, real routes or database (none exist), Lighthouse, `pnpm build` (forbidden locally), keyboard checks at 1280, the unauthenticated or signed-in real-route journeys.

## Open issues and risks
- The contract is a proposal; shapes may change.
- Real routes show the error state until Backend serves them; no sample data leaks into them.
- Wrong typed-back amount: the unit test covers the inline error; the Chromium run showed no `role=alert`, only that the review stays. Worth a look in QA.
- Receipt screen is not in this slice; the receipt link points to `/receipt` under the same deal.
- The word "best" in `invites.ts` (`invite.terms.views.best`) belongs to another slice; none in this one.

## Decisions needed
Backend 1: confirm the contract above, especially the single acknowledge endpoint and `versions: []` before issue.

## Next steps
Backend publishes `docs/api/`; adjust `contract.ts`; QA runs axe and screen readers; add the receipt screen.
