# Remove the legacy free-listing publish path (B-4)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/remove-legacy-publish · **Base:** main

## What changed and why
`OfferService.publishOffer` had two paths. The current one (ADR-035) checks a pass and publishes through `PassService.publishUnderPass`. The old one ran when `deps.passes` was missing: it claimed a founding number (first 30 startups), set a 30-day listing clock (`LISTING_DAYS`), set `is_founding_listing`, and otherwise answered `402 payment_required` with `amount_cents: 3900`. Every runtime wiring (`src/server/offers/runtime.ts`) passes `passes`, so the old path was reachable only from unit tests built before passes existed. It is removed, and `passes` is now a required dependency, so an offer cannot be published without an entitlement check by construction.

Not removed: the route `POST /api/v1/offers/{id}/publish` (it is the current way an offer goes live), the offer state machine (`publish_free`, `publish_paid`), the tick's listing expiry, all tables and columns, the config constants. No migration.

## Files
- `src/server/offers/service.ts`: legacy branch deleted, `passes` required, unused constants import and `DAY_MS` removed.
- `src/server/offers/repository.ts`, `repository.drizzle.ts`: `hasFoundingListing`, `claimFoundingNumber`, `publishOffer`, `PublishChange` removed (no other caller; grep clean), plus the now-unused `CLAIM_ATTEMPTS` and `rowsOf`.
- `src/server/offers/fake-repository.test-utils.ts`: same methods and `loseNextPublish` removed.
- `src/server/offers/fake-passes.test-utils.ts` (new): in-memory stand-in for the two pass methods the offer service calls.
- `src/server/offers/service.test.ts`, `src/server/offers/handlers.test.ts`, `tests/security/auth-and-offers-review.test.ts`: build the service with fake passes.
- `src/config/constants.ts`: comment only.

Routes touched: none changed (`POST /api/v1/offers/[offerRef]/publish` keeps its code; only the service behind it lost the dead branch).

Tests removed (pinned the legacy behaviour only): service.test.ts "numbers founders in order", "asks for payment once the founding cohort is full", "charges for a second listing", "lets a startup that holds a number ... use it"; handlers.test.ts "answers 402 in the PRD shape once the founding cohort is full" (amount_cents 3900).
Tests rewritten for the pass model: service "publishes a draft as live under an active pass", new "answers payment_required with no pass"; audit row test now expects `pass_id`; handlers "publishes a draft under a pass" and "answers 402 payment_required with the pass options when there is no pass". No test was loosened and none is `it.fails`.

## What I ran and saw
See the PR body for exact counts. Real pass publishing (single-statement bind and publish, races) remains covered by `src/server/passes/service.db.test.ts`.

## Open issues and risks
- Proposals, not done (need approval): `offers.is_founding_listing`, `offers.listing_starts_at`, `offers.listing_ends_at` and `startups.founding_partner_number` are no longer written by publish (pass publishing sets them false/null). Dropping them needs a migration and an ADR. The tick's `listing_ends_at` expiry and extension (Backend 1 / tick) only act on rows that no longer arise from publishing; leave until the founder confirms no legacy live rows exist in any environment.
- Constants `FOUNDING_COHORT_SIZE`, `LISTING_PRICE_CENTS`, `LISTING_DAYS` are now unread; ADR-035 says keep them. `tests/invariants/float-money.test.ts` uses a string sample only. Removal is a founder call (PRD C-01..C-03).
- Offer state `pending_payment` and event `publish_paid` stay in the state machine (not mine to change).
- Copy `pw.faq.a4` in `src/components/copy/marketing.ts` still says "A new public listing is $39" and `rb.body` says "No listing fee": content, not touched; flag to Content.

## Decisions needed
Founder/Architect: drop the listing columns and constants later? Content: update the $39 FAQ line.

## Next steps
Architect to decide the schema proposal above.
