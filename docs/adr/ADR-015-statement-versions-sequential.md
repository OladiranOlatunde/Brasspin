# ADR-015: Statement versions are sequential, with no cap

| | |
|---|---|
| **Status** | **Accepted as a decision.** Founder ruling R14, 3 December 2026. **The PRD says "once" in four places. PRD §1.5 change control was approved on 4 December 2026 (R31, [ADR-032](ADR-032-prd-change-control-approved.md)); the PRD edit itself is not yet made. R29 ([ADR-030](ADR-030-no-revision-after-acknowledgement.md)) bars founder revision after acknowledgement.** |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R14: statement versions are sequential. A founder revision and an integrity correction each add a version, with no cap." |
| **Resolves** | OQ-39, in part (the "once" limits and how the two causes combine) |
| **Changes PRD text?** | **Yes.** US-10 (one corrected v2), US-11 ("Revise statement once"), §10.5.5 ("ONCE"), §10.6.2 `POST /deals/{id}/statement/revise` ("Once"). |

## 1. Context

*Requirement.* `settlements` is append-only with `version` and `unique (deal_id, version)`. The PRD allows one founder revision (US-11) and one corrected v2 after cleared integrity flags (US-10), and does not say what happens when both occur (`docs/runbooks/disputes.md` open item 2). It has no `superseded_at` or `is_current` column (OQ-39).

## 2. Decision

*Approved decision.*

1. Versions are sequential: a new statement for a deal is `max(version) + 1`, with no gaps.
2. A **founder revision** adds a version. An **integrity correction** adds a version. Neither is limited, and they are not limited together.
3. There is no cap on the number of versions.

*Proposal (Architect, mechanics within the ruling).*

- The new version number is assigned inside the transaction that locks the deal row (`SELECT ... FOR UPDATE`). `unique (deal_id, version)` is the backstop.
- The current statement is the row with the highest `version`. Earlier versions stay visible (US-11). No column is added to mark supersession.
- A founder revision requires `revision_reason`. An integrity correction stores the cleared rule codes there.
- The two causes are told apart by `audit_log.action` (`settlement.revise` and `settlement.integrity_correct`), not a new column.
- Every new version re-checks the terms hash (INV-13) and recomputes `inputs_hash` (INV-09). The statement lines still sum to the total and stay within the cap (INV-02, INV-03).
- `POST /deals/{id}/statement/revise` requires an `Idempotency-Key` (ADR-016).

## 3. Alternatives considered

| Option | Why not |
|---|---|
| One revision per cause (two in total) | Founder ruled no cap |
| One revision in total (PRD as written) | Founder ruled otherwise |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: it removes an undefined case (both causes on one deal) by removing the limit.

## 5. Consequences

- `smallint` holds 32,767 versions, far beyond use.
- Disputes runbook open item 2 is answered; Content updates it.

## 6. Risks

| Risk | Note |
|---|---|
| No cap lets a founder reissue a statement repeatedly, including after the creator acknowledged | Open question below. Recommendation: allow revision only while the deal is `statement_issued` or `paid_marked`, before creator acknowledgement |
| Repeated revisions wear down a creator | Each is visible and reasoned; the creator can dispute (ADR-010) |

## 7. Not decided by this ruling

OQ-39 stays open for:

- which deal state applies while version n+1 awaits acknowledgement;
- whether a prior `founder_marked_paid` carries over to the new version;
- what the receipt points to when `receipts.settlement_id` names an earlier version (one receipt per deal);
- whether revision is allowed after `paid_marked`, `completed` or `disputed`.

The last point is the one to answer before Backend builds `revise`.

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R14). PRD change control pending | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
