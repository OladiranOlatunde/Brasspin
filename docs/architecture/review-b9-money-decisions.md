# Architect review: B9 money decisions (Backend's list) against the PRD

**Date:** 7 December 2026. **Reviewed:** `docs/B9_MONEY_DECISIONS.md` (Backend, on `backend/flags-guard`, #126) against `docs/Brasspin_PRD.md` §10.5.3, §10.6, §10.7, §10.8, US-11 and the `payment_confirmations`, `receipts` and `reliability_events` tables. I read those PRD sections. I did not run any code.

**Result.** The PRD already answers most of the questions, so most of them are not founder decisions. **Three of the recommendations I gave the founder on 6 December were wrong.** They are corrected here and the founder should not approve them as written. Backend must build what the PRD says.

## Corrections to my own earlier recommendations

| Topic | What I recommended | What the PRD says | Governs |
|---|---|---|---|
| Partial payment | Allow partial amounts; move on when the sum reaches the total; corrections as new rows of a `correction` kind | US-11: any amount is accepted. A different amount shows the creator "Marked paid: $X. Statement total: $Y." The deal becomes `paid_marked` once. `payment_confirmations.kind` has only `founder_marked_paid`, `creator_acknowledged`, `creator_disputed`, `auto_unacknowledged` | **PRD.** No summing, no `correction` kind. The mismatch is shown, not blocked |
| Who resolves a dispute | An operator | §10.5.3 and R9, R26: `disputed --creator resolves--> completed`; `disputed --founder resolves--> completed_unacknowledged`. Each writes an audit row and a receipt | **PRD.** The two parties resolve it. Brasspin does not mediate (US-11) |
| Event values and money | `value_cents` events count but "cannot move money" without a verified commercial source | §10.8, §10.9 evidence classes: **founder-signed** (valid HMAC from the founder's key) conversions and revenue are counted and labelled. Creator-reported never counts toward ladders | **PRD.** Valid HMAC-signed server events count, and are labelled founder-signed |

## Item by item

### 1. Statements and acknowledgement

| Backend's proposal | Verdict |
|---|---|
| Thin service passes approved deliverables and metrics to the engine, unchanged | **Agree.** §10.7 says the engine is a pure function and `settlement/index.ts` is not edited. Backend only calls it |
| Settle on what is recorded, label gaps, never estimate | **Agree, with the PRD's gates added.** `settle_after` is the last window end plus `LATE_EVENT_GRACE_HOURS` (C-52, 48 h). Before the engine runs: (a) no approved deliverable → `lapsed`, **no statement** (§10.7.2); (b) any creator-reported number that would change the result → `awaiting_founder_review` for **3 days**, then `decision.accept = false` if the founder is silent; (c) conversions flagged "under review" are excluded and listed; (d) the stored terms hash must equal the deal's `terms_hash` (INV-13), else block and alert the operator |
| Version 2 only by operator | **Agree.** R14: versions are sequential with no cap. R29 (ADR-030): after acknowledgement, only a platform integrity correction, which is operator-only (OQ-59 default) |
| Acknowledgement window 7 days | **Agree, but the clock starts at `paid_marked`**, not at the statement (§10.5.3: `paid_marked --7 days--> completed_unacknowledged`). Separately, 7 days after the statement with no mark-paid the founder and creator get a reminder (US-11), and at 14 days the deal is "payment overdue" on the founder's record (a `payment_overdue` row in `reliability_events`) |

### 2. Payment handshake

| Backend's question | Answer |
|---|---|
| Amount must equal total? | No. Any amount; mismatch shows the warning above (US-11). Body is exactly `{ method, reference, amount_cents }` (§10.6) |
| Methods and reference format | `method` is one of PayPal, Wise, bank, Stripe, other (US-11). `reference` length: not in the PRD. Proposed default: 1 to 100 characters, logged as a default in `docs/OPEN_QUESTIONS.md` |
| Correct a mark-paid | Not in the PRD. No correction path in V1. A wrong mark is handled by the creator disputing (US-11 edge cases). Needs a founder decision only if you want a correction path |
| Due-date column | The PRD stores none for payment; the 7 and 14 day marks are computed from the statement's `created_at`. Do not add a column |
| Idempotency-Key | Required (R15, OQ-56) |
| Write | A `payment_confirmations` row with kind `founder_marked_paid`, plus the audit row, in one transaction with the deal transition |

### 3. Disputes

| Question | Answer |
|---|---|
| Exits from `disputed` | Creator resolves → `completed`; founder resolves → `completed_unacknowledged`. Both write an audit row and a signed receipt (R9, R26). The deal machine needs these two events added (it has none today, as Backend found) |
| Reasons | `not_received`, `wrong_amount`, `other`, plus a note of at most 300 characters (§10.6). Not 500 as I proposed |
| Window | The creator disputes within 7 days of `paid_marked` (US-11) |
| Effect on money records | None. `settlements` is append-only. A dispute writes a `creator_disputed` row and a `dispute_raised` reliability event |
| Quota under a pass | A dispute does not return a deal to the pass (quota restoration stays a stub) |
| Not mediated | Brasspin does not mediate or hold funds (K3). No operator "resolution" feature |

### 4. Receipts

| Backend's proposal | Verdict |
|---|---|
| Write on `acknowledge` and on `completed_unacknowledged` | **Disagree on the second.** US-11 and the journey table say the receipt is created on acknowledgement. R9/R26 also give a receipt on dispute resolution. For `completed_unacknowledged` by timeout the PRD says it does not count as a confirmed settlement; do not issue a public-facing receipt unless the founder confirms. Needs a founder answer (default: no receipt on silence) |
| Payload: deal id, terms hash, settlement id and version, total cents, dates, method; no references, emails or handles unless public | **Agree.** The table's `is_public`, `show_spend`, `allow_search_engines` flags control visibility; defaults are private |
| `canon_version` 1, with a bump rule (OQ-62) | **Agree.** Bump only with a new test-vector file and a migration note |
| Void is operator-only, no un-void | **Agree** (`voided_at` exists; no un-void in the PRD) |

### 5. Event ingest

| Backend's proposal | Verdict |
|---|---|
| Route `POST /api/v1/events` | **Change.** The PRD route is `POST /api/track/event` (§10.6). Use it |
| Per-startup key, shown once, "hashed or encrypted?" | **Encrypted.** PRD table has `secret_enc bytea`, AES-256-GCM, because verifying an HMAC needs the secret. A hash cannot verify it |
| Header and window | `X-BD-Signature: t=<unix>,v1=<hex>`, `v1 = HMAC_SHA256(secret, t + "." + rawBody)`, `|now - t| ≤ 300 s` (C-29) |
| Response | `202 { "status": "counted" | "stored_excluded" | "duplicate" }`; `401/403/429` per the IR rules |
| Idempotency | By `event_id` per site; also `(link, click_token, event_type)` and `(site, user_ref, event_type)` (§10.7.4 item 7) |
| Body size and rate limit | Not in the PRD. Proposed defaults: 64 KB, 600 per minute per startup. Log as defaults |
| Which events count | Founder-signed HMAC events count and are labelled (see correction above). Browser pixel events must have an `Origin` in the startup's registered domains (1 to 3) |
| Out-of-window events | Stored, excluded, reason `out_of_window` (§10.7.4 item 4) |

## What this means for the founder

You do not need to approve most of B9 as a set of choices. The PRD decides it. The founder is asked only for:
1. Whether `completed_unacknowledged` by silence issues a receipt (default: no).
2. Whether a founder may correct a mistaken mark-paid (default: no, the creator disputes).
3. Two defaults to log: `reference` length 1 to 100, ingest 64 KB and 600 per minute.

Everything else is Backend's to build against the cited PRD lines. The earlier "approve B9 as recommended" request is **withdrawn**: three of its items were wrong.

## Checks Backend must show before merge
- INV-13 terms-hash check blocks a statement on mismatch (test).
- `lapsed` with no statement when nothing is approved (test).
- 3-day review path, silent founder → creator-reported excluded (test).
- Mismatch amount shows the PRD warning text and still moves to `paid_marked` (test).
- Reminder at 7 days, overdue at 14 days from the statement, `payment_overdue` row (test).
- Dispute exits both ways write audit rows and receipts (tests).
- Ingest: bad signature, window ±300 s, duplicate `event_id`, out-of-window, unregistered `Origin` (tests).
