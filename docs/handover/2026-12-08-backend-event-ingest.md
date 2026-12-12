# Event ingest: POST /api/track/event (PR #TBD)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/event-ingest · **Base:** main

## What changed and why
`POST /api/track/event` (PRD 10.6.2, 10.6.3, 10.8.4, 10.9; Wave 2 task backend-2 section 2; ruling 3). Two credentials: `X-BD-Signature: t=<unix>,v1=<hex HMAC_SHA256(secret, t + "." + rawBody)>` (server path, stored `source=server`, `evidence_class=server_verified`, i.e. the founder-signed label) or a browser `Origin` in the startup's registered domains (pixel path, `source=pixel`, `instrumented_client_event`). Answers `202 {status: counted | stored_excluded | duplicate}`. The body is read under a 64 KB byte counter before any HMAC work; 600 events per minute per startup, 429 with `Retry-After`, drops counted in `ingest_rate_windows` and read through `droppedSummary(startupId)` (no UI). Signing secrets are `secret_enc` AES-256-GCM under a key derived from the new `PIXEL_SECRET_KEY`.

This branch includes migration 0011 (commit cherry-picked from PR #169, identical files). Merge #169 first; this PR's diff then shrinks to the ingest code.

## Files
`src/server/ingest/` (`body.ts`, `signature.ts`, `secret-box.ts`, `payload.ts`, `classify.ts`, `service.ts`, `handler.ts`, `repository.ts`, `repository.drizzle.ts`, `runtime.ts`, tests), `src/app/api/track/event/route.ts`, `src/config/constants.ts`, `src/config/env.ts` (+ test), `.env.example`, `src/server/http/mutating-routes.test.ts`, migration 0011 files.

## What I ran and saw
See the PR body for the exact counts. Not measured: p95 <= 200 ms (no load run).

## Open issues and risks
- All DB access is in `repository.drizzle.ts` (no user, no tenant). It must join the system path (`withSystem`, ADR-042) when #168 lands; `ingest_rate_windows` and `conversion_events` belong in that policy group.
- `INGEST_LATE_EVENT_GRACE_HOURS` duplicates `LATE_EVENT_GRACE_HOURS` (48) from PR #155 on purpose, to avoid a duplicate export on merge. Unify after #155 merges.
- The PRD rate figure C-30 (120 per site per minute) conflicts with ruling 3 (600 per startup); the ruling is used.
- Slice 3 reads: `conversion_events.source`, `evidence_class`, `excluded_reason` (`not_a_conversion`, `test`, `unknown_ref`, `future_timestamp`, `time_travel`, `late_event`). `out_of_window` is applied at settlement, not here.
- Not implemented: IR-07 self-referral (needs the founder and creator email-hash scheme), IR-10 hold, `customer_ref` (PRD 10.6.5; no column), the site/rotate-secret endpoints (`POST /pixel/site`, `/rotate-secret`), pruning old `ingest_rate_windows` rows.

## Decisions needed
1. Accept `text/plain` as well as `application/json` (so a cross-origin `sendBeacon` needs no preflight)? Done; a preflight handler also exists.
2. `user_ref` dedupe (IR-06) applies to every type as the PRD states, including purchases.
3. A `verify` or `ping` event is stored as `stored_excluded / not_a_conversion`.
4. Pixel-path `occurred_at` is the time of receipt; the browser's clock is ignored.

## Founder ruling log (2026-12-08)
- (a) 600 events per minute per startup: already implemented (`INGEST_RATE_LIMIT_PER_MINUTE`), tests unchanged.
- (b) `text/plain` accepted on ingest: kept; test "rejects the wrong content type (415) and accepts text/plain" in `handler.db.test.ts`.
- (c) Purchases dedupe on event id; customers = distinct `user_ref`. NOT APPLIED as asked, because it conflicts with the PRD, which wins: PRD 10.9 IR-06 (docs/Brasspin_PRD.md line 3232) says "Duplicate `event_id` **or same `(site, user_ref, type)`**: return duplicate; count once", and section 10.4.5 (line 2819) defines `conversion_dedupe` on `(link_id, click_token, event_type)`, i.e. one purchase per click. The code follows both, so a repeat purchase by the same user is a `duplicate`, and revenue does not add up across repeat purchases. PRD 7.5.1 (line 1549) says repeat payments do not add customers, which agrees with IR-06 for the customer count.
  - Done: `countCustomers(db, {startupId, siteId?, linkId?, eventType, from, to})` in `src/server/ingest/customers.ts` (read-only): count of distinct `user_ref` over counted events (`excluded_reason is null`, `user_ref` not null) in `[from, to)`. Slice 3 can read it.
  - To honour the ruling the founder must first amend PRD IR-06 (the PRD is not editable by this lane). Code change after that: drop the `(site, user_ref, type)` advisory-lock check for `purchase` in `repository.drizzle.ts`. Schema change (separate tiny schema-only PR, not in #173): replace `conversion_dedupe` with a form that does not cap purchases per click, e.g. a partial unique index `(link_id, click_token, event_type) where click_token is not null and event_type <> 'purchase'` (drop and recreate the index; the `(site_id, event_id)` unique constraint already gives event-id dedupe). Settlement counting by distinct `user_ref` would then use `countCustomers`.
  - Tests: second purchase same user, new event id -> `duplicate` (PRD behaviour, test "ruling (c) vs IR-06"); same event id twice -> `duplicate`; `countCustomers` tests (distinct user_ref, excluded and null user_ref ignored, window and site filters, repeat purchases stored under different event ids count one customer).

## Next steps
Merge #169 then this PR; slice 3 consumes the labels; the pixel PR (`backend2/pixel-script`) is independent.
