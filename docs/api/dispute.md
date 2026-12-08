# POST /api/v1/deals/<deal-id>/dispute

The creator reports that the payment marked as sent is not right. This is the endpoint behind "There's a problem" / "Report a problem" (US-11). Brasspin does not mediate, decide or hold money.

**Status:** on main (`src/server/acknowledgement/`, `src/server/domain/dispute-input.ts`; PRD 10.5.3, US-11; founder rulings 1 and 11). PRD 10.6.2 names the path `/deals/{id}/statement/dispute`; the built path has no `/statement/`.

## Who may call

The creator on the deal only. The founder gets `403`. A non-party or unknown deal gets `404`.

## Effect

Deal `paid_marked` to `disputed` (event `dispute`, actor creator), only while the deal was marked paid less than 7 days ago. One SQL statement writes the deal change, a `payment_confirmations` row (`creator_disputed`, with the reason), an audit row (`deal.dispute`, which also holds the note), one `dispute_raised` reliability event against the founder (a count, never free text), and three E-18 notices queued (creator, founder and the support address; the payload holds ids only). No receipt.

## Headers

`Origin` (same origin), `Content-Type: application/json`, `Idempotency-Key` (required).

## Body

| Field | Type | Rules |
|---|---|---|
| `reason` | string, required | `not_received`, `wrong_amount` or `other`. Otherwise `422`, "Choose a reason." |
| `note` | string, null or omitted | Optional. Control characters (including line breaks and tabs) are removed, then the ends are trimmed. At most 300 characters (code points) after that (`DISPUTE_NOTE_MAX_CHARS`): `422`, rule `invalid`, "Keep the note to 300 characters." Empty after cleaning is stored as null. |

Any other field: `422`, `rule: "unknown_field"`. The note is kept in the audit row, not in a column, and is not returned by any endpoint today.

## Responses

| Status | `error.code` | When |
|---|---|---|
| 200 | none | Disputed. Body below. |
| 401 | `unauthorized` | Not signed in |
| 403 | `forbidden` | Cross-origin request, or you are the founder ("Only the creator answers a payment marked as sent.") |
| 404 | `not_found` | Not a UUID, unknown deal, or not a party |
| 409 | `state_conflict` | Deal not `paid_marked` ("A deal that is <status> cannot be disputed."); the 7 days have passed; or the deal changed while answering |
| 409 | `state_conflict`, `rule: "in_progress"` | Same key still running |
| 422 | `validation_error` | Wrong content type; missing, malformed or reused `Idempotency-Key`; body not JSON, too large, or failing the table above |
| 429 | `rate_limited` | More than 20 dispute requests by this user in an hour; `Retry-After` set |
| 500 | `internal_error` | Misconfigured or unexpected failure |

Order of checks: origin, session, deal id shape, idempotency key, rate limit, content type, body, then party, role, state and window.

## Rate limit

20 per user per hour (`DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR`, scope `deal_dispute`; assumed figure).

## Idempotency

Required. Replay with the same key returns the first `200` with `Idempotent-Replayed: true` and writes nothing. A repeat with a new key gets `409` (the deal is already `disputed`).

## Example

```http
POST /api/v1/deals/<deal-id>/dispute
Origin: <app-origin>
Content-Type: application/json
Idempotency-Key: <key>

{ "reason": "wrong_amount", "note": "The statement total was higher than what arrived." }
```

Response `200`:

```json
{ "deal_id": "<deal-id>", "status": "disputed" }
```

Exits from `disputed` (creator or founder resolves) have no HTTP route yet.
