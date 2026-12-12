# Invite not-open headers and decision log

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/invite-not-open-headers · **Base:** main

## What changed and why
- `GET /api/v1/invites/{token}` now sends `Cache-Control: private, no-store` and `Referrer-Policy: no-referrer` on every not-open answer (unknown, malformed, expired, revoked, declined, accepted by someone else, suppressed), as the open answer already did. Status and body are unchanged. The sign-in-link route is untouched. QA's `it.fails` pin was flipped to a normal test.
- `docs/architecture/open-questions.md`: new decision log OQ-83 to OQ-89, each labelled founder ruling, Architect default or Backend default. OQ-64 to OQ-82 are used elsewhere, so numbering starts at 83. OQ-49 gets a pointer.

## Files
- src/server/invites/handlers.ts (failure() takes optional headers; view passes TOKEN_HEADERS)
- tests/db/invite-abuse.db.test.ts (pin replaced by an all-outcomes test)
- docs/architecture/open-questions.md, this file

## What I ran and saw
See the PR body for lint, typecheck and full test counts. The new test fails without the handler change and passes with it (verified by reverting the handler).

## Open issues and risks
- Items (b) and (e) to (g) are not in the written rulings file; they are labelled as relayed or Backend defaults. Ingest `text/plain` is a Backend default. The 429 for token lookups does not carry the two headers (it is not a not-open answer).
- The known flaky invite pending-cap race test may need one rerun.

## Decisions needed
Founder: confirm `bp_system`, the 24-hour versus 3-attempt outbox conflict, C-30 wording, and sign-in-link limits.

## Next steps
Outbox sender, ingest, RLS policy PRs per the task file.
