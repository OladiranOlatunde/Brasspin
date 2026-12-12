# B9 (H): money-logic decisions needed before Backend writes the rest

Written by Backend, 6 Dec 2026. CLAUDE.md section 4 says money logic and state machines need your approval, and `settlement/index.ts` is off limits to me. Deliverables (B9, item 1) are built (#109, #110, #117). The four items below are **not started**. Each lists what I would build and the exact decisions I need. Defaults are mine, marked *proposed*; none is in the PRD unless it cites a section.

What exists today: tables `settlements`, `payment_confirmations`, `receipts` (all append-only for the app role; receipts allow four control columns); deal states `statement_issued -> paid_marked -> completed | disputed` with guards in `src/server/domain/states/deal.ts`; the pure settlement engine in `src/server/domain/settlement/` (read-only for me); `canon_version` columns on `settlements` and `receipts`. No writer exists for any of them.

## 1. Statements and acknowledgement
Build: tick step that issues a statement (T8: `measuring -> statement_issued`, and the review-deadline variant), writes one `settlements` row per version from the engine, and the creator `acknowledge` endpoint.
Decisions needed:
1. **Who calls the engine and with which inputs?** I propose a thin service that loads approved deliverables and metrics and passes them to the existing engine unchanged. Confirm I may call `settlement/index.ts` exports without editing them.
2. **What is the settle moment** when metrics are late or missing (`settle_after` passed, no events)? Proposed: settle on what is recorded, label gaps, never estimate.
3. **Revisions:** `revisionReason` exists. Who may trigger version 2 (founder only? operator?) and until when?
4. **Acknowledgement window length** (`withinAcknowledgementWindow`). The guard exists; the constant is not set. Proposed: 7 days (the payment handshake copy already says seven), then `acknowledgement_window_elapsed -> completed_unacknowledged` by the tick.

## 2. Payment handshake (mark paid)
Build: founder `mark_paid` (method, reference, amount) writing `payment_confirmations` with `Idempotency-Key` required (OQ-56).
Decisions needed:
1. **Amount rule:** must the amount equal `settlements.total_cents` exactly, or may a partial amount be recorded (the UI has a "partial amount" state)? If partial: does the deal stay `paid_marked`, and what does the creator see?
2. **Methods allowed** (free text vs a fixed list) and **reference format**/length.
3. **Can a founder correct a mark-paid** after it is written? The table is append-only, so a correction would be a new row of another `kind`; confirm the kinds list.
4. **Reminders** (due date, overdue) are Emails and Ops lane; I need only the due-date field. Which column holds it? (`deliverables.due_at` is not it.)

## 3. Disputes
Build: creator `dispute` (reason), operator resolution.
Decisions needed:
1. **Resolution actions** and who performs them (ADR-010, ADR-027 define exits `completed` / `cancelled`?). I need the exact transitions out of `disputed` and the actor, since the deal machine currently has no event leaving it.
2. **Reason list** (fixed codes vs free text, max length).
3. **Does a dispute freeze or change money on record?** I assume it changes nothing in `settlements`; confirm.
4. **Quota effect** under a pass: does a dispute give a deal back? (Related to the undecided quota restoration stub in `src/server/passes/quota.ts`.)

## 4. Receipts
Build: write the receipt on `acknowledge` (and `completed_unacknowledged`), with `canon_version` stored, `content_hash` of the canonical payload, creator/founder visibility controls.
Decisions needed:
1. **Canonical payload fields** (what exactly is hashed and shown publicly). Proposed: deal id, terms hash, settlement id and version, total cents, dates, method; **no** references, emails or handles unless the creator makes it public.
2. **Which `canon_version`** to write today (1, the column default) and the rule for bumping it. OQ-62.
3. **Void:** operator-only `voided_at`; confirm no un-void.
4. **Public page** is Frontend; I only need the redaction rules above.

## 5. Event ingest with HMAC
Build: `POST /api/v1/events` (and pixel/server events) authenticated by an HMAC of the body with a per-startup key, replay window, idempotent by event id, writing `conversion_events` (append-only).
Decisions needed:
1. **Key model:** one secret per startup, shown once, stored hashed or encrypted? (`stripe_connections` says envelope-encrypted; this is a different secret.) Rotation rules.
2. **Replay window** (proposed 5 minutes, the same as the payment webhook) and **max body size**.
3. **Value field:** are `value_cents` events trusted from the founder's server, or only counted when a verified commercial source exists (IR-21/D-17)? Affects which events can move money.
4. **Attribution:** how an event is tied to a deal (promo code, link id), and what happens to an event for a deal that is not `measuring`.
5. **Rate limits** per startup (proposed 600/min).

## What I am doing meanwhile
Nothing on these five. I am continuing with the unblocked list (flags guard, route audit, and review fixes on the open PRs).
