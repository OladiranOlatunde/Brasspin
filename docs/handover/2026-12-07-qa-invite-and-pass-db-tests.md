# Invite abuse and pass webhook tests on real Postgres (PR #128)

**Lane:** qa · **Date:** 2026-12-07 · **Branch:** qa/invite-and-pass-db-tests · **Base:** main

## What changed and why
- `tests/db/invite-abuse.db.test.ts`: token guessing, replay, expired, revoked, concurrent accepts, cross-tenant, hashed at rest, and (founder rulings of 7 Dec) 256-bit tokens, 7-day expiry, and the sealed outbox token (AES-256-GCM, opened here with an independent implementation; blanked after send, on revoke and on expiry).
- `tests/db/pass-webhooks.db.test.ts`: bad signature (14 shapes), the 300-second replay window, duplicate delivery (sequential and 8 concurrent connections), refund before payment, unmatched event then redelivery, amount mismatch. Signatures are computed independently with `node:crypto`.
- Earlier QA entries for this branch are in `docs/HANDOVER.md` (written before ADR-040).

## Files
`tests/db/invite-abuse.db.test.ts`, `tests/db/pass-webhooks.db.test.ts`, this file.

## What I ran and saw
- With local Postgres 16 and main merged in: `pnpm exec vitest run tests/db`: 2 files, 78 passed, 1 expected fail.
- The expected fail is the not-open invite answer: it still lacks `no-store` and `no-referrer` (the headers exist on other invite answers, not on this one). Flips when Backend adds them.
- Mutation checks: address lock removed fails 2; expiry `<=` to `<` fails 1; replay window widened fails 5; duplicate short-circuit removed fails 3; refunded guard removed fails 1; token stored unsealed fails 5; blank-on-revoke removed fails 1.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: see the PR body for the counts of the last push.
- CI on the previous head `dcbe030`: `checks`, `db`, `secret-scan` all success (read from the check-runs API).

## Open issues and risks
- The Polar signature scheme is still UNVERIFIED against a live delivery.
- The not-open answer headers (above).

## Decisions needed
None.

## Next steps
Flip the headers pin when Backend adds them. Polar sandbox tests when the products exist.
