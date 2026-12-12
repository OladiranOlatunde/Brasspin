# Handover: B-1 findings 2 and 3 (Codex review of #124)

Date: 7 December 2026. Role: Backend Engineer. PR base: `main`.

## Finding 2: idempotency storage held the raw invite token
- `createInvite` and `resendInvite` answered with `private_link_path` (`/invite/<token>`), and the idempotency runner stored the whole response, so the token sat in `idempotency_keys.response_body`. Accept stored the path `/api/v1/invites/<token>/accept` in the `route` column.
- Fix: `createBodySeal` (`src/server/idempotency/body-seal.ts`, AES-256-GCM, key derived by HKDF from `INVITE_HASH_SECRET`, the same scheme as the outbox token). The runner takes an optional `seal` and `routeScope`. Create and resend store a sealed body and replay the original; accept is keyed by `/api/v1/invites/accept/<sha256 of the token>`. If a stored body cannot be opened (secret changed) the replay answers 409 and never guesses.
- Not covered by the DB test: resend (the cooldown makes it slow to arrange). It uses the same sealed code path as create, and the runner test covers the seal itself.
- Consequence to know: rotating `INVITE_HASH_SECRET` makes stored create and resend answers unreplayable for up to 24 hours (the key TTL).

## Finding 3: RLS
ADR-042 (proposed) sets out the two options and recommends a founder waiver for the soft launch with an RLS migration right after. Nothing built. Mandatory cross-tenant tests added in `src/server/cross-tenant.db.test.ts`.

## Not in this PR
Finding 4 (YouTube budget) is a separate PR against `main`.

## Decisions needed
Founder: the RLS waiver or requirement (ADR-042). ADR numbers 041 and 042 assume ADR-040 is the handover ADR; renumber if not.
