# Polar sandbox and production setup checklist (two passes)

**For the founder.** Written approval for Polar (D-29) was given on 6 December 2026. Keep that record with the Polar account. Nothing in this list has been done: no Polar account, product or webhook was touched in the writing of it.

**Verified against the code:** names below come from Backend's branch `backend/flags-guard` (#126, stacked and unmerged): `src/config/env.ts`, `src/server/passes/checkout-client.ts`, `src/server/passes/events.ts`, route `src/app/api/webhooks/polar/route.ts`. If those change, this list changes.
**Not verified:** Polar's own screens, field names and fees. Check each step against Polar's current documentation. The code's checkout request shape is marked unverified by Backend until it has been tried once against the sandbox.

**Do not use the word "payout" in any Polar product text** (K3). The founder pays creators directly. Wording of record: "Founders pay creators directly." (OQ-57 default).

## 1. Two separate organisations or environments

Sandbox and production are separate. Do the whole list in the sandbox first. The code calls `https://sandbox-api.polar.sh` only (founder decision: sandbox only until the sandbox test passes).

## 2. Products (create in the sandbox, then repeat in production)

Both are **one-time purchases, not subscriptions.** No automatic renewal, no stored card for renewal (ADR-035). The 12 months of the annual pass are an entitlement the app tracks, not a Polar subscription.

| Field | Campaign Pass | Founding Annual Pass |
|---|---|---|
| Name | Campaign Pass | Founding Annual Pass |
| Type | One-time | One-time |
| Price | **$49.00 USD** (4900 cents, `CAMPAIGN_PASS_PRICE_CENTS`) | **$199.00 USD** (19900 cents, `FOUNDING_ANNUAL_PRICE_CENTS`) |
| Pricing | Fixed price. No pay-what-you-want, no discount codes, no trial | Same |
| Description (plain, no escrow, wallet or payout wording) | "One launch: one offer and up to 5 deals. You pay creators directly." | "Up to 20 deals over 12 months, across any offers. You pay creators directly. Limited to the first 20 founders." (the 20 deals and 20 founders are pending OQ-80 and OQ-81: confirm before publishing) |
| Tax | Per your tax advisor. Set Polar's tax handling deliberately; do not leave the default unexamined | Same |
| Benefits / licence keys / file downloads | None | None |
| Visibility | Not listed publicly. The app creates the checkout | Same |

Record the two **product ids**. They go into `POLAR_PRODUCT_CAMPAIGN_ID` and `POLAR_PRODUCT_FOUNDING_ID`.

## 3. Access token

Create an organisation access token with the **minimum scopes** needed to create checkouts. Store it as `POLAR_ACCESS_TOKEN` in the host secret store. It never goes in the repository, a screenshot or a chat message.

## 4. Webhook

| Field | Value |
|---|---|
| URL | `https://<your production origin>/api/webhooks/polar` (sandbox: your staging origin) |
| Events | `order.paid` and `order.refunded`. The code ignores every other type |
| Secret | Generate in Polar. Store as `POLAR_WEBHOOK_SECRET` (at least 16 characters). Different secret for sandbox and production |

The route has no session and no Origin header. The signature is the only credential (OQ-60 exemption). Backend checks the signature by hand; there is no Polar SDK.

## 5. Checkout return

The app sends `success_url`. Confirm that Polar's allowed redirect list (if it has one) includes your origin. The return page polls `GET /api/v1/passes/{id}` (OQ-24 on the return route is still open).

## 6. Sandbox test (all must pass before live checkout)

1. Start a Campaign Pass checkout from the app. Confirm the amount shown is $49.00 and the product name is right.
2. Pay with Polar's sandbox test card. Confirm the pass becomes `active` and the founder can publish one offer.
3. Replay the same `order.paid` event from Polar's dashboard. Confirm nothing changes (event id is recorded in `webhook_events`).
4. Send `order.refunded`. Confirm the pass becomes `refunded` and the bound offer pauses.
5. Start a Founding Annual checkout and abandon it. Confirm the seat is released after the hold (30 minutes, `PASS_SEAT_HOLD_MINUTES` proposed).
6. Send a webhook with a wrong signature. Confirm `401` and no state change.
7. Record the results (pass or fail, with the date) in `docs/HANDOVER.md`.

## 7. Production switch

Only after step 6 passes and you have decided OQ-80 (annual pass value), OQ-81 (seats) and the refund terms: create the two products in production, set the four environment variables in the host, point the webhook, buy one pass yourself with a real card, then refund it. Switching the checkout host from sandbox to production is a code change (Backend) and needs your explicit go-ahead.

## 8. What to do if Polar approval is withdrawn or checkout fails

Leave `/pricing` in the "not open yet" state, keep the flags off, and invite founders manually without payment while you fix it. Do not take payment any other way.
