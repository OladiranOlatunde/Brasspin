# GET /api/v1/deals/<deal-id>/receipt

> **PENDING #178. This endpoint is NOT on main.** It exists only in the open pull request #178 (branch `backend/b1-receipts`). Everything below is taken from that branch (`src/server/receipts/handlers.ts`, `service.ts`, `src/server/domain/receipt.ts`) and describes what it will do if it is merged unchanged. Until then a call to this path on main answers `404`. Re-check this page against the merged code before relying on it.

The deal's receipt, for its two parties.

## Who may call

The deal's two parties (`can(user, "deal:read")`). Everyone else, an unknown deal, a malformed id and a deal that has no receipt all give the same `404 not_found` ("Receipt not found."), so nothing can be probed.

## When a receipt exists (#178)

Written in the same SQL statement that moves the deal: when the creator acknowledges (`paid_marked` to `completed`) and when the creator resolves a dispute (`disputed` to `completed`). None on the 7-day silence, on a dispute, or when the founder resolves a dispute (founder ruling 1; the PRD still says the founder exit writes one and needs change control). One receipt per deal.

## Request

No body. No `Origin` or `Idempotency-Key`. Session cookie required. No rate limit.

## Responses

| Status | `error.code` | When |
|---|---|---|
| 200 | none | Receipt exists and you are a party |
| 401 | `unauthorized` | Not signed in |
| 404 | `not_found` | See above |

All carry `Cache-Control: private, no-store` and `Vary: Cookie` (the privacy flags can change at any time).

## Response body (200)

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Receipt id |
| `deal_id` | uuid | |
| `status` | `"issued"` or `"withdrawn"` | Withdrawn when an operator voided it |
| `payload` | object | See below. What the hash covers. |
| `content_hash` | string | Hash of the canonical payload |
| `hash_matches` | boolean | False if the stored payload no longer hashes to `content_hash`. The hash proves the payload is unchanged, not that every underlying claim is true. |
| `is_public`, `allow_search_engines`, `show_spend` | boolean | Privacy flags (creator: public and search; founder: spend) |
| `startup_name` | string | |
| `creator` | `{ handle, display_name }` | Visible to the two parties whatever the flags say |
| `created_at` | ISO 8601 UTC | |

`payload`: `payload_version` (1), `deal_id`, `terms_hash`, `settlement_id`, `settlement_version`, `total_cents` (integer cents, shown to both parties whatever `show_spend` says), `method` (payment method or null), `resolution` (`acknowledged` or `dispute_resolved_by_creator`), `settlement_issued_at`, `paid_marked_at`, `completed_at`.

**Never in the receipt:** the mark-paid reference, any email address, or a handle inside the payload.

## Example (shape only)

```json
{
  "id": "<receipt-id>",
  "deal_id": "<deal-id>",
  "status": "issued",
  "payload": {
    "payload_version": 1,
    "deal_id": "<deal-id>",
    "terms_hash": "<64 hex characters>",
    "settlement_id": "<settlement-id>",
    "settlement_version": 1,
    "total_cents": 25000,
    "method": "Wise",
    "resolution": "acknowledged",
    "settlement_issued_at": "2026-12-03T00:00:00.000Z",
    "paid_marked_at": "2026-12-05T09:30:00.000Z",
    "completed_at": "2026-12-06T14:00:00.000Z"
  },
  "content_hash": "<64 hex characters>",
  "hash_matches": true,
  "is_public": false,
  "allow_search_engines": false,
  "show_spend": false,
  "startup_name": "<startup-name>",
  "creator": { "handle": "<creator-handle>", "display_name": "<creator-name>" },
  "created_at": "2026-12-06T14:00:00.000Z"
}
```

Not in #178: the public `/r/[id]` page, `PATCH /receipts/{id}/visibility`, `receipt_id` in the acknowledge response.
