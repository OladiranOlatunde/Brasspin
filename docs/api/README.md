# Brasspin API: statement and payment handshake

**Status:** written 8 December 2026 against `origin/main` at b22e0de, from the handlers, services and constants in `src/server`. Where the PRD (10.6) and the code differ, the code is what exists and the difference is listed under "Gaps" below. There was no `docs/api/` folder before this one, so this README sets the page format: method and path, who may call, headers, body, responses, limits, idempotency, examples.

Placeholders: `<deal-id>` is a deal UUID, `<key>` is an `Idempotency-Key` you choose, `<app-origin>` is the app's own origin (`APP_ORIGIN`). Nothing here is a real id, address or secret.

## Pages

| Page | Endpoint | On main |
|---|---|---|
| [statement.md](statement.md) | `GET /api/v1/deals/<deal-id>/statement` | yes |
| [mark-paid.md](mark-paid.md) | `POST /api/v1/deals/<deal-id>/statement/mark-paid` | yes |
| [acknowledge.md](acknowledge.md) | `POST /api/v1/deals/<deal-id>/acknowledge` | yes |
| [dispute.md](dispute.md) | `POST /api/v1/deals/<deal-id>/dispute` | yes |
| [receipt.md](receipt.md) | `GET /api/v1/deals/<deal-id>/receipt` | **pending #178** (open PR, not on main) |

## Conventions shared by every endpoint (PRD 10.6.1, existing implementation)

- Base path `/api/v1`. JSON in and out, `application/json; charset=utf-8`. Money is integer cents (`*_cents`, USD). Times are ISO 8601 UTC strings.
- Auth: the session cookie. No session gives `401 unauthorized`.
- Successful responses carry `Cache-Control: private, no-store` and `Vary: Cookie`. The statement GET adds the same header to its errors too; the error responses of the three POSTs do not set it. Never cache any of these.
- Deal ids that are not a UUID, deals that do not exist and deals you are not a party to all give the same `404 not_found`, so ids cannot be probed.

### Mutating requests (POST)

| Header | Rule | Failure |
|---|---|---|
| `Origin` | Required. Must equal `<app-origin>` exactly. A browser sets it; other clients must send it. | `403 forbidden`, "This request must come from the app." |
| `Sec-Fetch-Site` | If sent, must be `same-origin`. | same `403` |
| `Content-Type` | `application/json` for mark-paid and dispute. Acknowledge takes no body; if it sends one it must be JSON. | `422 validation_error`, `field: "content-type"`, `rule: "content_type"` |
| `Idempotency-Key` | Required on all three POSTs (PRD R15). 1 to 255 printable ASCII characters, no spaces. | `422 validation_error`, `field: "Idempotency-Key"`, `rule: "required"` or `"format"` |

Body limit 256 KiB (`MAX_BODY_BYTES`): `422`, `field: "body"`, `rule: "too_large"`. Invalid JSON: `422`, `field: "body"`, `rule: "json"`.

### Idempotency (the three POSTs)

- Scope is user + route path + key; keys live 24 hours (`IDEMPOTENCY_KEY_TTL_HOURS`).
- Same key, same body, first call finished with a 2xx: the stored response is returned with the same status and body, plus the header `Idempotent-Replayed: true`. Nothing runs again. The body is compared in canonical form (key order and spacing do not matter).
- Same key, different body: `422 validation_error`, `field: "Idempotency-Key"`, `rule: "key_reused"`.
- Same key, first call still running (up to 60 seconds, `IDEMPOTENCY_IN_FLIGHT_SECONDS`): `409 state_conflict`, `rule: "in_progress"`.
- Only a 2xx is stored. A 4xx or 5xx frees the key, so you can fix the request and retry with the same key.
- A new key sent for work already done is not a replay: the state check answers `409 state_conflict` (the database write is also guarded by the deal's current status, so a double submit or a race writes once).

### Error body (PRD 10.6.1)

```json
{ "error": { "code": "state_conflict", "message": "A deal that is measuring cannot be marked paid.", "request_id": "req_8f2a1c9d" }, "allowed": [] }
```

`details` is present on validation errors: `[{ "field": "...", "rule": "...", "message": "..." }]`. On a `409 state_conflict` from these endpoints the list of allowed actions sits beside `error` as a top-level `allowed` (always `[]` today), not inside `error.details` as PRD 10.6.1 says.

| HTTP | `code` | Meaning on these endpoints |
|---|---|---|
| 401 | `unauthorized` | Not signed in |
| 403 | `forbidden` | Cross-origin request, or you are a party but not the one who may do this |
| 404 | `not_found` | Unknown deal, not a party, or (receipt) no receipt |
| 409 | `state_conflict` | Deal not in the right state, window passed, key in progress |
| 422 | `validation_error` | Header or body rule |
| 429 | `rate_limited` | `Retry-After: <seconds>` is set |
| 500 | `internal_error` | Misconfigured server or unexpected failure; logged with `request_id` |

### Rate limits (per user, one hour window)

| Endpoint | Scope | Limit | Constant |
|---|---|---|---|
| mark-paid | `mark_paid_founder` | 30 per founder per hour | `MARK_PAID_PER_FOUNDER_PER_HOUR` |
| acknowledge | `deal_acknowledge` | 20 per creator per hour | `DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR` |
| dispute | `deal_dispute` | 20 per creator per hour | `DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR` |
| statement GET, receipt GET | none | none | Authenticated GETs carry no rate limit today |

The counter is consumed only by a request that passed the earlier checks (after body validation for mark-paid; after the idempotency check for the other two). The 20 per hour figure is an assumption (the PRD gives none), logged in the constants file.

## Which endpoint does "I received it" call? (answer to Frontend's open question)

**Short answer.** `POST /api/v1/deals/<deal-id>/acknowledge` is the only creator "acknowledge" endpoint, and it is the one behind **"I received it"**. It does not serve a separate "acknowledge the statement" step, because the PRD does not define one.

**Evidence.**

- PRD 10.5.3 has exactly one creator-acknowledge transition: `paid_marked --creator acknowledges--> completed (receipt created)`. The statement stage before it is `statement_issued --founder marks paid--> paid_marked`; there is no creator transition out of `statement_issued`.
- PRD 10.5.5: `settlement v1 issued -> founder marks paid -> creator acknowledges | disputes | silence (7 days)`.
- PRD 10.6.2 lists one row for the creator: `POST /deals/{id}/statement/acknowledge · /dispute`. PRD 10.6.3 gives its contract: empty body, `200 { "deal_status": "completed", "receipt_id": "..." }`.
- PRD US-11 Gherkin: "Creator acknowledges: When I click 'I received it' Then the deal is 'completed' and the receipt is created". US-11 edge cases: "Partial payment: creator may acknowledge or dispute"; PRD EC-21 ("Dispute or acknowledge") and US-09 ("they can acknowledge the statement or dispute it (US-11)") point at the same acknowledge, after the founder marks paid.

**Mapping of the two Frontend buttons.**

| Button | Where | Maps to |
|---|---|---|
| "I received it" (`ph.cta.creator`) | `src/components/payment-handshake/payment-handshake.tsx`, deal in `paid_marked` | `POST /api/v1/deals/<deal-id>/acknowledge` (empty body). Its sibling "There's a problem" / "Report a problem" maps to `POST /api/v1/deals/<deal-id>/dispute`. |
| "Acknowledge statement" | `src/components/statements/statement-view.tsx` (local state only today, no network call) | **No endpoint.** See gaps. |

**Gaps (listed, not built).**

1. **No pre-payment "acknowledge statement" endpoint, and no state for it.** The deal machine refuses `acknowledge` unless the deal is `paid_marked` (`409 state_conflict`). If product wants the creator to acknowledge a statement version while the deal is still `statement_issued`, the PRD does not define it; it needs a PRD decision (state, endpoint, effect on the 7-day window and the receipt) before anyone builds it.
2. **Acknowledging a revised version.** PRD 10.5.5 and US-11 say the creator "must acknowledge" a revised version. `POST /deals/{id}/statement/revise` is not built, and the "revise rules after acknowledgement" (R29, ADR-030) are listed in the PRD change log as not changed. The acknowledge endpoint takes no version number, so it cannot name which version is being acknowledged.
3. **Path.** PRD 10.6.2 puts acknowledge and dispute under `/statement/` (`/deals/{id}/statement/acknowledge`). The built routes are `/deals/{id}/acknowledge` and `/deals/{id}/dispute`. Only the built paths work.
4. **Response shape.** PRD 10.6.3 shows `{ "deal_status", "receipt_id" }`. The built response is `{ "deal_id", "status" }`. `receipt_id` is not returned (receipts are in #178, and its handover lists `receipt_id` in the acknowledge response as not built). A client gets the receipt through `GET /deals/<deal-id>/receipt` once #178 is merged.
5. **Statement GET shape.** PRD 10.6.3 shows one flat statement with `inputs` and `payment` blocks. The built GET returns `versions: []` of statement versions without those two blocks (see [statement.md](statement.md)).
6. Not built at all: `POST /deals/{id}/statement/revise`, `PATCH /receipts/{id}/visibility`, the HTTP route for resolving a dispute.
