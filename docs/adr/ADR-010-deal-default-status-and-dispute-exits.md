# ADR-010: Deal default status is `awaiting_confirmation`; `disputed` gets explicit exits

| | |
|---|---|
| **Status** | **Update, 4 December 2026: the founder accepted the exit proposal as written (R26, [ADR-027](ADR-027-disputed-exits-confirmed.md)).** **Accepted** for the default and for the principle of exits. **The destination states, actors and guards of the exits are an Architect proposal that needs founder confirmation (section 3).** Founder ruling R9, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R9 (OQ-36, 37): deal default status is the creator-confirmation state. disputed gets explicit exits to resolved states, each writing a signed receipt. Use the PRD's state names." |
| **Resolves** | OQ-36. OQ-37, **only the `disputed` item** |
| **Changes PRD text?** | Not on the founder's list, but yes in effect: PRD §10.4.2 `deals.status default 'active'` and §10.5.3 (no exit from `disputed`). Recommend including both in change control. |

## 1. Context

*Requirement.* PRD §10.4.2 gives `deals.status` a default of `active`. §10.5.3 says an accepted application becomes `awaiting_confirmation` (F-47, D-31), so a deal inserted without a status would skip creator confirmation (OQ-36). `paid_marked` to `disputed` has no exit; FES-001 §17.4 and E-18 promise "Mark as resolved" with no state behind it (OQ-37, `docs/runbooks/disputes.md` open item 1).

*Existing implementation (verified).* `src/server/domain/states/deal.ts` sets the initial state explicitly (`DEAL_INITIAL_STATE`) and notes the database default is still `active`. It has no transition out of `disputed`.

## 2. Decision

*Approved decision.*

1. **Default.** `deals.status` defaults to `awaiting_confirmation`. A new migration runs `alter column status set default 'awaiting_confirmation'`. Free rebooks set `invited` explicitly. The code already sets the state explicitly; the default is the safety net.
2. **Exits.** `disputed` is no longer a dead end. It has explicit, named, guarded transitions to resolved states. Each writes an `audit_log` row and a signed receipt, as the PRD defines receipts (`receipts.content_hash`).
3. **No new state names.** Only states in PRD §10.5.3 are used.

## 3. Proposal that needs founder confirmation

The ruling does not name the destination states, the actors or the guards. This is the Architect's reading. Nothing below is approved until the founder says so.

| Event | From to | Actor | Meaning | Receipt |
|---|---|---|---|---|
| `resolve_confirmed` | `disputed` to `completed` | Creator | Creator confirms the matter is settled and the payment received | Written. Counts as a confirmed receipt (INV-04 holds) |
| `resolve_unconfirmed` | `disputed` to `completed_unacknowledged` | Founder | Founder marks it resolved and the creator has not confirmed | Written, with the resolution recorded in `payload`. Does not count as a confirmed settlement (consistent with US-11) |

Points the founder needs to settle:

1. Are those the two destinations, and are those the actors? FES §17.4 shows "Mark as resolved" on both sides.
2. Is there a time window or a tick step? None is proposed. A disputed deal can sit open indefinitely.
3. Does a resolved dispute erase the recorded dispute count? Recommendation: no. The PRD says the dispute count is recorded, counts only.
4. The `payment_confirmations.kind` list has no "resolved" value. Options: add kinds (data-model change; recommended) or derive the resolution from `audit_log` and the receipt `payload`.
5. `receipts.deal_id` is UNIQUE and a disputed deal has no receipt, so one receipt per deal still holds.

## 4. Alternatives considered

| Option | Why not |
|---|---|
| Remove the default so every insert must be explicit | Founder chose a default |
| Leave `disputed` terminal | Founder ruled it gets exits |
| Add a `resolved` state | Ruling says use the PRD's state names |

## 5. Rationale

Founder ruling; no rationale was supplied. Architect's reading: the default closes a path where work starts on unconfirmed terms; the exits remove a stuck state that the FES already shows a button for.

## 6. Consequences

- Backend adds the events to `deal.ts` once the proposal is confirmed. QA updates `tests/state-machine` for the new transitions.
- Data model: default change in §4.9; transitions in §5.3.
- OQ-37 stays open for: timers with no tick step (72 h expiry, extension auto-grant, reminders, draft reminder, founder-caused delay), declined or expired invite, `completed_unacknowledged` to `completed`, cancel from `awaiting_confirmation`, the overlap between `active` to `lapsed` and `measuring` to `lapsed`, and deliverable `cancelled`.

## 7. Risks

| Risk | Note |
|---|---|
| A founder resolves a dispute alone and gets a receipt | The receipt must show it is unconfirmed by the creator and must not count as confirmed |
| Exits interact with statement revision | See ADR-015 |

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R9). Section 3 awaits confirmation | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
