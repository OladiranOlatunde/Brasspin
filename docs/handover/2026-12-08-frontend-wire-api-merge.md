# #98 wire public offer reads: merge of main and a server-side offer read

**Lane:** frontend · **Date:** 2026-12-08 · **Branch:** frontend/wire-api · **Base:** main

## What changed and why
- Merged `main` (normal merge commit, no force-push). Conflicts were the flag gating (`BOARD_ENABLED`, `notFound()` when off) against the wired pages, `docs/HANDOVER.md`, and `terms-block.tsx`.
- **The offer page reads the offer on the server** (`src/components/offers/load-offer.ts`, through Backend's own `GET /api/v1/offers/{slug}` handler). Before, `generateMetadata` took the robots tag from sample data and the body was fetched in the browser, so a real ended offer would have been indexable and the first response was empty. Now an ended, missing or unreadable offer is `noindex` in the first response, a missing offer is a 404, and the body is in the HTML.
- `OfferDetailApi` (client fetch) is removed. A deliverable with no calendar date (the API gives none) prints "Set in the agreed terms".
- `docs/components.md` gains the `OfferBoard` row (`components-doc.test.ts` requires it).

## Files
`src/app/(public)/offers/[slug]/page.tsx` and `page.test.tsx`, `src/components/offers/{load-offer,load-offer.test}`, `src/components/invites/invite-terms.ts`, `src/components/copy/{offers,invites}.ts`, three render tests that now mock `load-offer`, `docs/components.md`.

## What I ran and saw
See the PR comment for commands and counts. NOT RUN: Chromium against a real database, `pnpm build`.

## Open issues and risks
- The board list (`/offers`) is still fetched in the browser; only the offer page is server-rendered.
- QA to confirm the noindex check for an ended offer on this branch before it is marked ready.

## Decisions needed
None.

## Next steps
QA confirms noindex for an ended offer; then a human merges.
