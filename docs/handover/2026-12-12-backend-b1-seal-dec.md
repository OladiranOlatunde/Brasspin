# Canonical encoding for stored invite responses

**Lane** backend · **Date** 2026-12-12 · **Branch** `backend/b1-seal-dec` · **Base** main at bfe171e

## What changed and why

Architect decision A6 covers the sealed create and resend responses used for idempotent replay (PRD §10.6.1). The decoder checks that each part re-encodes exactly before opening it. This rejects spelling changes that preserve the bytes authenticated by AES-GCM. The writer, key derivation, schema and replay lifetime stay unchanged.

## Files

- `src/server/idempotency/body-seal.ts` checks the IV, tag and ciphertext.
- `src/server/idempotency/body-seal.test.ts` covers the three alternate encodings. The existing edit test now always changes the bytes, even when the ciphertext already ends in AA.

## What I ran and saw

- `node_modules/.bin/vitest run --root /tmp/seal-vitest body-seal.test.ts` with the new test and the original decoder from bfe171e. Three passed and all three A6 regressions failed. An IV with padding, a tag with an unused bit set and ciphertext with an unused bit set each returned the plaintext.
- `node_modules/.bin/vitest run src/server/idempotency/body-seal.test.ts` after the change. Six passed, including all three A6 cases, canonical round-trip and confidentiality, randomisation, and rejection of edits, wrong keys and malformed inputs.

## Open issues and risks

A stored response rewritten in a noncanonical form now takes the existing failed-replay path. The current writer already emits canonical text.

## Decisions needed

None.

## Next steps

Record repository-wide checks and CI separately. Status at this handoff is tested.
