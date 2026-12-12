# Backend 2 (new engineer): RLS, ingest, conversion pay, Polar, dependencies

Read the README here first. You and Backend 1 work at the same time: do not touch the deal state machine, statements, mark-paid, disputes or receipts (Backend 1). Run subagents per slice.

## 0. Small PRs first (each from `main`, merge-ready same day)
1. **`@axe-core/playwright`** as a dev dependency (founder approved, ruling 6): exact version at least two weeks old, lockfile updated, no other change. Tell Frontend and QA when it merges.
2. **Env:** add `PASS_CHECKOUT_ENABLED`, `PASS_SELLER_NAME`, `PASS_REFUND_URL` to `.env.example` with placeholders and comments, and a test that fails when `src/config/env.ts` reads a variable that `.env.example` omits.
3. **Sign-in link for invites (ruling 14):** `POST /api/v1/invites/[token]/signin-link` sends an Auth.js email link to the invited address only, rate limited, always 202, no enumeration, no-store and no-referrer. Tests: unknown, expired and revoked tokens answer identically; no email goes anywhere but the locked address.
4. **Legacy publish path removal (B-4)** with QA's test updates; list every route and test touched.

## 1. RLS before launch (ruling 4; amend ADR-042)
Amend ADR-042 to *accepted design* with: the `withTenant(db, {userId, role}, fn)` wrapper (`set_config('app.user_id', ..., true)` inside the request's transaction), a `system` path for webhooks, tick, operator and ingest (separate role or policy, reviewed), and the policy set for every tenant table in the ADR's list, one policy per command. Order: wrapper and system path; `deal_invites`, `passes`, `deals`; then the rest, one PR per group. Each group needs: policies in a migration (use the migration protocol), a cross-tenant test **as the application role** proving the database itself refuses, and an `EXPLAIN` on realistic seeded data for any join policy. Publish the `withTenant` interface in your first PR so Backend 1 can code against it. Check that the pool settings work (no session-level state; ADR-041).

## 2. Event ingest and pixel (PRD §10.6, §10.8, §10.9)
`POST /api/track/event`; `X-BD-Signature: t=..,v1=HMAC_SHA256(secret, t+"."+rawBody)`, ±300 s; 202 `counted|stored_excluded|duplicate`; `secret_enc` AES-256-GCM; body hard cap 64 KB read before the HMAC check; 600 per minute per startup with `Retry-After` and a founder-visible dropped count (ruling 3); late-event grace 48 h (C-52); browser pixel events need an `Origin` in the startup's registered domains (1 to 3); founder-signed events are counted and labelled, they cannot move money without the verified source rules. Tests: replay, wrong signature, clock skew, duplicate, oversize, wrong origin, rate limit.
Then the **pixel script** and its install check, served with cache headers, no cookies from the wrapper (L-04).

## 3. Conversion-based pay wiring
Connect counted, labelled events to the settlement input through the existing engine (no second settlement implementation). Evidence classes and the three ladders (conversion, customer, revenue) need a verified source to publish (P-09, S-09): confirm and test.

## 4. Polar and passes
Webhook shape fixture test now; verify against a real sandbox event once the founder creates the products (NOT VERIFIED until then). Comp-pass operator grant: amount 0, audit row, cap of 10 enforced in code, non-operator gets 403. Concurrent accepts at the 30-deal limit and the 21st founder seat: tests.

## 5. Email outbox sender
A sender for `notifications_outbox` (Resend, 100 a day on the free plan), sealed invite tokens blanked after send, retries with backoff, a daily-cap guard that defers instead of dropping. Tests with a fake transport.
