# POST /api/v1/deals/<deal-id>/acknowledge

The creator confirms the payment arrived. This is the endpoint behind **"I received it"** (US-11) and it is the only creator-acknowledge endpoint. It does not acknowledge a statement before payment; see "Which endpoint does 'I received it' call?" in [README.md](README.md).

**Status:** on main (`src/server/acknowledgement/`; PRD 10.5.3, 10.5.5, US-11; tick T11; founder rulings 1 and 11). PRD 10.6.2 names the path `/deals/{id}/statement/acknowledge`; the built path has no `/statement/`.

## Who may call

The creator on the deal only. The founder, who is a party, gets `403`. A non-party or unknown deal gets `404`.

## Effect

Deal `paid_marked` to `completed` (event `acknowledge`, actor creator), allowed only while the deal was marked paid **less than 7 days ago** (`ACKNOWLEDGEMENT_WINDOW_DAYS`; at exactly 7 days the window has elapsed). One SQL statement writes the deal change, a `payment_confirmations` row (`creator_acknowledged`) and an audit row (`deal.acknowledge`). No receipt is written on main; receipts arrive with #178 (see [receipt.md](receipt.md)). After 7 days of silence the tick moves the deal to `completed_unacknowledged`, with no receipt.

## Headers

`Origin` (same origin), `Idempotency-Key` (required). `Content-Type` only if a body is sent.

## Body

None. No body, `{}` or whitespace is accepted. Any field: `422`, `field: "body"`, `rule: "unknown_field"`, "This request takes no body." A body that is not JSON or not sent as `application/json`: `422`.

## Responses

| Status | `error.code` | When |
|---|---|---|
| 200 | none | Acknowledged. Body below. |
| 401 | `unauthorized` | Not signed in |
| 403 | `forbidden` | Cross-origin request, or you are the founder ("Only the creator answers a payment marked as sent.") |
| 404 | `not_found` | Not a UUID, unknown deal, or not a party |
| 409 | `state_conflict` | Deal not `paid_marked` ("A deal that is <status> cannot be acknowledged."); the 7 days have passed ("The 7 days to answer this payment have passed."); or another answer or the tick got there first ("The deal changed while it was being answered. It is now <status>.") |
| 409 | `state_conflict`, `rule: "in_progress"` | Same key still running |
| 422 | `validation_error` | Missing, malformed or reused `Idempotency-Key`; body not empty |
| 429 | `rate_limited` | More than 20 acknowledge requests by this user in an hour; `Retry-After` set |
| 500 | `internal_error` | Misconfigured or unexpected failure |

Order of checks: origin, session, deal id shape, idempotency key, rate limit, body, then party, role, state and window.

## Rate limit

20 per user per hour (`DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR`, scope `deal_acknowledge`; the figure is an assumption).

## Idempotency

Required. Replay with the same key returns the first `200` with `Idempotent-Replayed: true`. A repeat with a new key gets `409` (the deal is already `completed`).

## Example

```http
POST /api/v1/deals/<deal-id>/acknowledge
Origin: <app-origin>
Idempotency-Key: <key>
```

Response `200`:

```json
{ "deal_id": "<deal-id>", "status": "completed" }
```

PRD 10.6.3 shows `{ "deal_status", "receipt_id" }`; the built response is the two fields above. Use `GET /deals/<deal-id>/receipt` ([receipt.md](receipt.md), pending #178) to find the receipt.
