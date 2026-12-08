# 8 December 2026: Frontend: receipt screens (private founder and creator, public `/r/[id]`)

**Lane:** Frontend. **Branch:** `frontend/receipts-live`. **Base:** `main`.

## What changed and why

Wave 2, slice C. The receipt screens now read real data through a proposed contract instead of hard-coded sample strings. Founder ruling 1: no receipt for silence; a receipt exists only after acknowledgement or a dispute resolution. A deal with no receipt shows a reason (unacknowledged, disputed, not settled), never an empty card.

- Private screens: `/creator/deals/[dealId]/receipt`, `/founder/deals/[dealId]/receipt`. Public page: `/r/[id]`.
- Creator can publish the receipt and, once public, allow search engines. The founder can allow spend to show. Both answer feedback yes/no. Public counts appear only from 3 responses (contract enforces it).
- Share tools: hide-amounts toggle, copy link, download image, post to X and LinkedIn. The image is built from the page's own CSS variables at download time; no colour literal in code.
- `/r/[id]`: an unknown id and a receipt that is not public return the same 404. Indexed only when `allow_search_engines` is true. A withdrawn receipt shows "This receipt was withdrawn".
- Until Backend ships the routes, the real pages show the error state. Nothing is invented.
- "Expired" is mapped to the withdrawn receipt (public) and the signed-out / not-yours screens (private).

## Proposed contract (Backend 1 to confirm; `src/components/receipts/contract.ts`)

- `GET /api/v1/deals/{dealId}/receipt` → `{state:"issued", viewer_role, receipt, sharing, public_path, feedback[], rebook_path}` or `{state:"none", viewer_role, reason: unacknowledged|disputed|not_settled}`. 401, 403 and 404 are handled.
- `POST /api/v1/receipts/{receiptId}/sharing` (Idempotency-Key) with one of `is_public`, `allow_search_engines`, `show_spend` → the issued receipt.
- `POST /api/v1/receipts/{receiptId}/feedback` `{question, answer}`.
- `GET /api/v1/receipts/public/{id}` → `{state:"public", receipt, allow_search_engines, feedback_counts}` or `{state:"withdrawn"}`; 404 identical for unknown and not public. `amount_cents` is null unless the founder allowed spend.

## Files

New under `src/components/receipts`: `contract.ts`, `receipt-model.ts`, `receipt-api.ts`, `receipt-card.tsx`, `receipt-screen.tsx`, `load-receipt.ts`, `mock-receipts.ts`, `receipt-preview.tsx`. Rewritten: `receipt-view.tsx`, `src/components/copy/receipts.ts`, the three route pages. Added: `src/app/preview/receipt/[state]/page.tsx` (non-production review aid, 16 states). Edited: `e2e/helpers/sample-pages.ts`, `docs/components.md`. Tests listed below; `receipt-view.test.tsx` was replaced by `receipt.render.test.tsx`.

## What I ran and saw

- `pnpm lint`: clean. `pnpm typecheck`: clean.
- `pnpm test`: 153 files passed, 1 skipped; 5933 tests passed, 7 expected fail, 116 todo. (First run failed one test: the float-money guard on a `1.5` literal in my test; changed to a string.)
- `pnpm vitest run src/components/receipts "src/app/(public)/r"`: 5 files, 69 tests passed (before adding the states sync test, which then ran in the full suite).
- Chromium audit (`auditDocument`, 44px targets at 390, horizontal overflow, page errors, status 200) over `pnpm dev`: all 16 `/preview/receipt/*` pages plus the real `/r/abc` page (error state), at 390 and 1280 px: no findings.
- Keyboard (Chromium, 390 and 1280): Tab order on creator, founder and public previews is skip link, controls, feedback Yes/No, links, with focus visible (2px solid outline). Space flips the creator publish checkbox and keeps focus on it.

## Acceptance bullets mapped to tests

- No receipt for silence / dispute: `receipt.render.test.tsx` (none states), `receipt-model.test.ts`.
- Private until published; spend only if allowed: `receipt.render.test.tsx`, `receipt-model.test.ts` (hidden amounts, null amount).
- Withdrawn, 404 identical, indexing only if allowed: `page.test.tsx` under `/r/[id]`, `receipt-model.test.ts`.
- Feedback counts only from 3: `receipt-model.test.ts`.
- Idempotency key kept across a lost reply: `receipt-api.test.ts`.
- Cookie forwarded for private only: `load-receipt.test.ts`.
- Every state structurally sound, no banned words: `receipt.render.test.tsx`; preview list in sync: `receipt-states.test.ts`.

## §14 level

Unit and render tests plus a Chromium structure audit on sample data. Not verified against a real Backend.

## NOT RUN

- axe (`@axe-core/playwright` is not installed); screen readers; Lighthouse (no staging); DB tests; `pnpm build` (forbidden locally).
- The Space key on the feedback Yes/No chips was not exercised (my script pressed Space on the search-engine checkbox); Tab reach was.
- Real routes: none exist, so the live pages were only seen in the error state.

## Open issues and risks

- The contract is mine until Backend confirms it. Field names may change.
- Copy marked "unworded" in `src/components/copy/receipts.ts` is generic wording the spec does not give; Content should word it.
- The share image is plain text on paper, not a designed card.

## Decisions needed

Backend 1: confirm or amend the contract. Content: word the "unworded" strings.

## Next steps

Wire to the confirmed routes, replace the error-state check with a real journey test, then run axe when the dependency lands.
