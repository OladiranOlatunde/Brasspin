# Two flaky tests, root-caused (PR number below)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend/b1-flaky-tests · **Base:** main

## Test 1: `store.db.test.ts` "20 simultaneous requests with one key run the handler once"

**Root cause: the test, not the code.** The test held the winning handler open for a fixed 30 ms and assumed all 20 callers claim the key inside that window. A caller that reaches the store after the winner has finished is a legitimate replay (200 with `idempotent-replayed`), not a 409. Under CPU contention a late caller does exactly that. The failing assertion was the status count (`expected [200, 200, 200, 200, 200, 200] to have a length of 1`); the earlier assertion `handler called once` passed in that run, so the handler never ran twice. The claim (`INSERT ... ON CONFLICT DO UPDATE ... WHERE ... RETURNING`, one statement, primary key serialises) is atomic and was not changed.

**Fix (test only):** the handler no longer sleeps. It waits until every caller is either answered or inside the handler, so nobody can arrive after completion. No retry, no sleep, no loosened assertion (same three assertions on handler count, one 200 and 19 409s, then the replay).
Proof the strengthened test still catches a real race: with the claim mutated to always report `claimed: true` (not committed) it fails with `expected "vi.fn()" to be called 1 times, but got 20 times` and does not hang.

**Evidence** (single test, `vitest run ... -t "20 simultaneous requests"`, 50 separate runs each, 6 busy-loop processes on 4 cores for the loaded runs):
- before, unloaded: 0/50 failures
- before, loaded: 1/50 failures (the 6x200 above)
- after, loaded: 0/50 failures

## Test 2: `invites/token.test.ts` "does not open under another secret, after an edit, or when blanked"

**Root cause 1 (test), already fixed on main by 70a12a8:** the old edit `parts[3].slice(0, -2) + "AA"` leaves the string unchanged when it already ends in `AA`, so no tampering happened and the token opened. Reproduced against the real functions: 200,000 runs of the old body, the edit was a no-op 795 times (0.40%) and the token opened exactly those 795 times. The current test on main flips a ciphertext byte, which always changes a byte; I made no further change to that assertion.

**Root cause 2 (code defect, found while checking the base64url hypothesis):** `openSealedInviteToken` decoded each part with `Buffer.from(x, "base64url")`, which ignores the unused trailing bits of the last character. The tag (22 characters) and the body (58 characters) each have 4 spare bits, so a different string decoded to the same bytes and AES-GCM accepted it. Measured: changing only the lowest bit of the last character opened the token 2000/2000 times for the body and 2000/2000 for the tag. After the fix: 0/2000 and 0/2000.

**Fix (code):** `src/server/invites/token.ts` accepts a part only if it re-encodes to exactly the string given (`decodeCanonical`), for IV, tag and body. New test "does not open a string that decodes to the same bytes but is not the canonical encoding" fails on the old code (3/3 runs) and passes on the new code.

## Not changed, worth knowing
`src/server/idempotency/body-seal.ts` decodes the same way and has the same malleability. Its sealed bodies are read back from our own database, never from a request, so it is not attacker-reachable; left alone to stay in scope. Say if you want the same canonical check there.

## Files
`src/server/idempotency/store.db.test.ts`, `src/server/invites/token.ts`, `src/server/invites/token.test.ts`, this file.

## What I ran and saw
See the PR description for the full-suite counts. Loop commands are quoted above; the 200,000-run measurement was a temporary test file that is not committed.

## Open issues and risks
The loaded-run counts are small samples (50). The failure was seen once in 50 loaded runs; the post-fix result of 0/50 is consistent with, not proof of, zero. The reasoning that makes it deterministic is the gate above.

## Decisions needed
Whether to apply the canonical check to `body-seal.ts` as well.
