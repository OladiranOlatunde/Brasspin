# Frontend: founder invite screen on the real routes

Lane: frontend · Date: 2026-12-08 · Branch: `frontend/founder-invite-live` · Base: `main` (6781713)

## What changed and why
The founder's invite screen was sample data only. It now has a real page at `/founder/offers/[slug]/invite` that reads the founder's offer and invites through the existing handlers and acts through the invite routes (create, send again, cancel) with an Idempotency-Key kept across lost replies.
- The private link is shown only from the create or send-again reply. It is never listed, stored, logged or put in a URL.
- "Email sent." shows only when `delivery_state` is `sent`; pending/unknown say we are still checking; not-sent and failed say so.
- The accepted invite links to the deal. 401/403/404 show "denied", 429 and 5xx show "try again" states; draft, paused or full offers show a "not live" state.
- The owner offer view has no payment schedule or promo-code flag, so the summary says the creator sees the schedule and the promo field appears only when the server asks for one (422 on `promo_code`).

## Files
- New: `src/app/(app)/founder/offers/[slug]/invite/page.tsx` (+ `page.test.tsx`), `src/components/invites/{founder-invite-contract,founder-invite-api,load-founder-invite,founder-invite-screen,offer-terms-summary}.ts(x)` and tests for contract, api, loader.
- Edited: `founder-invite-view.tsx`, `invite-types.ts`, `mock-invites.ts`, `terms-block.tsx` (export `lineText` only), `copy/invites.ts`, `founder-invite.render.test.tsx`, `e2e/helpers/sample-pages.ts`, `docs/components.md`.

## What I ran and saw
See the PR body for the exact commands and counts.

## Open issues and risks
- Expect merge conflicts with #144 in `founder-invite-view.tsx`, `invite-types.ts`, `mock-invites.ts`, `copy/invites.ts` and `docs/components.md`. New copy keys use a `founder.invite.*` prefix to avoid key clashes. After #144 merges, the founder `TermsBlock` adapter is unused.
- No browser run of the new page; no staging data.

## Decisions needed
- Should the owner offer view expose the payment schedule and `uses_promo_codes` so the founder summary can show them? (Backend)

## Next steps
Review the draft PR; rebase onto main after #144 and resolve the files above.
