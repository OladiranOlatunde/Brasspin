# GET /api/v1/deals/<deal-id>/statement

Statement history of a deal: every issued version, oldest first. Read only.

**Status:** on main from this change (PRD 10.6.2 "Statement: GET /deals/{id}/statement, Parties"; shape from PRD 10.6.3 "Get statement", reduced as described below). Implementation: `src/server/statement-read/`, pure shape in `src/server/domain/statement-view.ts`.

## Who may call

The deal's two parties: the creator on the deal and the founder who owns the offer's startup (`can(user, "deal:read")`). Anyone else, and any unknown deal id, gets the same `404`.

## Request

No body, no query. No `Origin` or `Idempotency-Key` (a GET changes nothing). Session cookie required.

## Responses

| Status | `error.code` | When |
|---|---|---|
| 200 | none | Always for a party, **including before any statement exists**: `versions` is `[]` |
| 401 | `unauthorized` | Not signed in |
| 404 | `not_found` ("Deal not found.") | Not a UUID, unknown deal, or you are not a party. Same body in all three. |
| 500 | `internal_error` | Server not configured, or unexpected failure |

Headers: `Cache-Control: private, no-store`, `Vary: Cookie` on every response above except the 500.

## Response body (200)

| Field | Type | Notes |
|---|---|---|
| `deal_id` | uuid | |
| `status` | string | The deal's status (PRD 10.5.3), e.g. `measuring`, `statement_issued`, `paid_marked`. Lets a screen tell "no statement yet" from "issued". |
| `currency` | `"USD"` | V1 is USD only |
| `versions` | array | Oldest first. `[]` until the statement run issues version 1. Sequential versions, no cap (PRD R14). |

Each version:

| Field | Type | Notes |
|---|---|---|
| `version` | integer | 1, 2, ... |
| `issued_at` | ISO 8601 UTC | |
| `terms_hash` | string | SHA-256 hex of the frozen terms the statement was computed from |
| `inputs_hash` | string | SHA-256 hex of the canonical inputs (INV-09) |
| `lines` | array of `{ code, label, cents }` | Integer cents; they sum to `total_cents` (INV-02) |
| `base_cents`, `bonus_cents`, `total_cents` | integer | Cents |
| `excluded_would_add_cents` | integer | What excluded creator-reported items would have added; not paid |
| `revision_reason` | string or null | Null for version 1 |

**Never in this response:** the mark-paid method, reference or amount, any email address, handle or name. Those live in `payment_confirmations` and `users`, which this endpoint does not read. The PRD's `inputs` block and `payment` block are not returned yet (see the gaps in [README.md](README.md)); payment state is `status` plus [mark-paid.md](mark-paid.md).

## Limits and rate limit

No rate limit (authenticated GETs have none today). Not paginated: a deal's versions are few.

## Example

Before the statement run issues anything (`200`):

```json
{ "deal_id": "<deal-id>", "status": "measuring", "currency": "USD", "versions": [] }
```

After version 1:

```json
{
  "deal_id": "<deal-id>",
  "status": "statement_issued",
  "currency": "USD",
  "versions": [
    {
      "version": 1,
      "issued_at": "2026-12-03T00:00:00.000Z",
      "terms_hash": "<64 hex characters>",
      "inputs_hash": "<64 hex characters>",
      "lines": [
        { "code": "BASE", "label": "Base pay for approved deliverables", "cents": 20000 },
        { "code": "VIEW_BONUS", "label": "View milestone bonus", "cents": 5000 }
      ],
      "base_cents": 20000,
      "bonus_cents": 5000,
      "total_cents": 25000,
      "excluded_would_add_cents": 0,
      "revision_reason": null
    }
  ]
}
```
