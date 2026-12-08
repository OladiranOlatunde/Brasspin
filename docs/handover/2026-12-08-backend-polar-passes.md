# Polar webhook fixture, comp-pass cap, deal-limit race fix (PR pending)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/polar-passes · **Base:** main

## What changed and why

Much of the pass code already existed on main (signature check, `order.paid` / `order.refunded` parsing, webhook handler, operator comp grant, seat reservation). This PR adds the missing evidence and two fixes.

1. **Webhook shape fixture test** (`webhook-fixture.db.test.ts`, real Postgres). Events are built at run time; the secret is `"s".repeat(40)`. Covers: valid signature accepted and pass activated; wrong secret, tampered body, garbage signature all 401; stale and future timestamp 401; replay of one webhook-id is 200 `duplicate` with one `webhook_events` row; non-JSON and non-object bodies 422; unknown event type 200 `ignored`; unknown pass 202; `order.refunded` refunds; the secret appears in no log line and no response body.
   **NOT VERIFIED against a real Polar sandbox event until the founder creates the products.** The scheme (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature` `v1,<base64>`, key = the secret's UTF-8 bytes) is what the code assumes. I could not reach Polar's documentation from this session (host not allowed), so I did not confirm it there either. Event field names (`subtotal_amount`, `metadata.pass_id`, `checkout_id`) are likewise the repo's assumption.
2. **Comp-pass cap.** `COMP_PASS_MAX = 10` in `src/config/constants.ts`. `grantComp` now runs in one transaction that takes `pg_advisory_xact_lock`, counts passes with `amount_cents = 0` (all statuses), and refuses with 409 `state_conflict`, `details.reason = "comp_cap_reached"` at the cap. No schema change. Test: 15 concurrent grants on 15 connections: exactly 10 succeed, 10 audit rows (`pass.comp_grant`, actor kind `operator`).
3. **Race fix at the 30-deal limit.** Evidence: the new test failed before the fix (8 of 8 simultaneous invites succeeded with 29 deals held, so 37 held). Cause: `checkDeal` is a read, and the invite insert was a separate statement. Fix: `createInvite` receives the annual cap (`passes.dealCap`) and, inside one transaction, takes a per-startup advisory lock, re-counts (same SQL as `countAnnualDeals`, now shared) and inserts only if there is room; otherwise `deals_used`, which the service turns into the same 402 `pass_deals_used` as before. Tests: 8 simultaneous invites at 29 held, exactly 1 sent; 2 pending invites plus 28 deals and 8 simultaneous accepts, exactly 30 deals.
4. **21st seat.** The existing `service.db.test.ts` already proves 21 simultaneous reservations give exactly 20 seats. Added: 19 seats sold, 8 simultaneous claims, exactly 1 wins, seat numbers are exactly 1..20 with no duplicates.

## Files

`src/config/constants.ts`, `src/server/passes/{repository.ts,repository.drizzle.ts,service.ts}`, `src/server/invites/{repository.ts,repository.drizzle.ts,service.ts}`; new tests `src/server/passes/{webhook-fixture,comp-cap,concurrency}.db.test.ts`, `src/server/passes/operator-runtime.test.ts`, extended `operator-handler.test.ts`; `src/server/passes/{operator-handler,operator-runtime}.ts` (fail closed); `src/server/invites/repository.drizzle.ts` merged with main (per-offer advisory lock kept, deal-limit check inside the same transaction); this file.

## What I ran and saw

Local, Postgres 16, own database. `pnpm lint` clean; `pnpm typecheck` clean; `pnpm test` with `DATABASE_URL`: first run 1 failed (the known flaky invite pending-cap race test, `invites/service.db.test.ts` "concurrent creates cannot exceed the cap"), rerun: 171 files passed, 1 skipped; 6060 tests passed, 9 expected fail, 116 todo. After merging origin/main and the operator work: 202 files passed, 1 skipped; 8269 tests passed, 9 expected fail, 118 todo (one earlier run had 1 failing concurrency test in a DB file; the immediate rerun was green). Not run: CI, e2e, anything against Polar.

## Open issues and risks

- **Operator model (founder ruled, 2026-12-08).** The bearer-secret endpoint `POST /api/v1/operator/passes` stays for comp passes: no operator user role, no schema change, `can()` unchanged. Acceptance: no valid secret gives 401 (a signed-in non-operator without the secret also gets 401, not 403), and an unset, empty or whitespace `OPERATOR_SECRET` fails closed (every request 401). Defect found by test and fixed: with the secret unset the runtime answered 500; it now answers the same 401 (the missing variable name is still logged, the secret never is). The handler also refuses outright when its configured secret is blank. Comparison was already `timingSafeEqual` over sha256 digests; a test pins it.
- **Not fixed, same race class:** `applications/service.ts` `acceptApplication` calls `checkDeal` then a separate accept statement, so simultaneous application accepts at the limit can exceed 30 (identified by reading the code, not by a failing test). The fix is the same lock, but it touches the application-accept statement that creates deals, which is close to Backend 1's deal code, so I stopped there.
- **Not fixed, found by test:** two simultaneous accepts of the same invite by a user with no creator profile yet: about half return 500 `internal_error` ("Could not save your profile") because `ensureCreator` races on the unique creator row. The existing "two simultaneous accepts" test only passes when the creator exists. Money-safe (no extra deal), but a double-click on a first accept can show an error.
- The advisory lock key is `pass-deal-cap:<startup id>` and `pass-comp-cap`; they only serialise code paths that use them.

## Decisions needed

None open on the operator endpoint (ruled). The comp cap counts every comp pass ever granted, whatever its status (founder ruled keep); a test pins that ended and refunded ones still count.

## Next steps

Founder creates the Polar products; replay one real sandbox delivery through the handler and compare it with the fixture. Apply the same lock to application accept (Backend 1 or with their agreement). Fix the first-accept creator-profile race.
