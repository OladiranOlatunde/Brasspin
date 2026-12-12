# POST /api/v1/deals/<deal-id>/statement/mark-paid

The founder records that they paid the creator **off-platform**. Brasspin holds and moves no money; this records what the founder says. "Marked paid" is not creator-confirmed receipt.

**Status:** on main (`src/server/payments/`, `src/server/domain/mark-paid-input.ts`; PRD US-11, 10.5.3, 10.6.1 R15).

## Who may call

The founder of the deal (`can(user, "deal:mark_paid")`). The creator, who is a party, gets `403`. A non-party or unknown deal gets `404`.

## Effect

In one SQL statement: deal `statement_issued` to `paid_marked` (event `mark_paid`, actor founder); one `payment_confirmations` row of kind `founder_marked_paid` against the newest statement version; an audit row `deal.mark_paid`; the creator's E-16 notice queued. An amount that differs from the statement total is recorded as given and shown to the creator as a difference ("Marked paid: $X. Statement total: $Y."); it is never corrected or summed.

## Headers

`Origin` (same origin), `Content-Type: application/json`, `Idempotency-Key` (required). See [README.md](README.md).

## Body (all fields required, no others allowed)

| Field | Type | Rules |
|---|---|---|
| `method` | string | One of `PayPal`, `Wise`, `bank`, `Stripe`, `other`. Matched ignoring case and surrounding spaces; stored in the canonical spelling. Otherwise `422`, rule `enum`: "Choose PayPal, Wise, bank, Stripe or other." |
| `reference` | string | Your payment reference. Control characters (Unicode Cc) and invisible format characters (Cf, such as zero-width spaces and bidi overrides) are removed, then the ends are trimmed. Must be 1 to 100 characters (code points) after that. Empty after cleaning: `422`, rule `min`. Over 100: `422`, rule `invalid`, "Keep the reference to 100 characters." |
| `amount_cents` | integer | Whole cents, 1 to 2,147,483,647. A float, zero, negative or too large value is `422`. |

Any other field: `422`, `rule: "unknown_field"`.

## Responses

| Status | `error.code` | When |
|---|---|---|
| 201 | none | Marked paid. Body below. |
| 401 | `unauthorized` | Not signed in |
| 403 | `forbidden` | Cross-origin request ("This request must come from the app."), or you are a party but not the founder ("Only the founder marks a statement paid.") |
| 404 | `not_found` | Not a UUID, unknown deal, or not a party |
| 409 | `state_conflict` | Deal is not `statement_issued` or has no statement ("A deal that is <status> cannot be marked paid."), or it moved between read and write ("This statement was already marked paid.") |
| 409 | `state_conflict`, `field: "Idempotency-Key"`, `rule: "in_progress"` | Same key still running |
| 422 | `validation_error` | Wrong content type; missing, malformed or reused `Idempotency-Key`; body not JSON, too large, or failing the table above |
| 429 | `rate_limited` | More than 30 mark-paid requests by this founder in an hour; `Retry-After` set |
| 500 | `internal_error` | Misconfigured or unexpected failure |

Order of checks: origin, session, deal id shape, content type, idempotency key, body, rate limit, then party, role and state.

## Rate limit

30 per founder per hour (`MARK_PAID_PER_FOUNDER_PER_HOUR`, scope `mark_paid_founder`).

## Idempotency

Required. A replay with the same key and body returns the first `201` body again with `Idempotent-Replayed: true` and writes nothing. A second submit with a new key gets `409` because the deal is already `paid_marked`.

## Example

Request:

```http
POST /api/v1/deals/<deal-id>/statement/mark-paid
Origin: <app-origin>
Content-Type: application/json
Idempotency-Key: <key>

{ "method": "Wise", "reference": "TXN-7788", "amount_cents": 25000 }
```

Response `201`:

```json
{
  "deal_id": "<deal-id>",
  "status": "paid_marked",
  "confirmation_id": "<confirmation-id>",
  "settlement_version": 1,
  "method": "Wise",
  "amount_cents": 25000,
  "statement_total_cents": 25000,
  "marked_at": "2026-12-05T09:30:00.000Z"
}
```

The reference is stored but is **not** returned and is never in the statement or receipt payloads.

Validation error `422`:

```json
{ "error": { "code": "validation_error", "message": "Enter the payment reference.",
  "details": [{ "field": "reference", "rule": "min", "message": "Enter the payment reference." }], "request_id": "req_8f2a1c9d" } }
```
