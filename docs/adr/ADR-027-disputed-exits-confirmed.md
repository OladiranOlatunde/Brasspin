# ADR-027: ADR-010 is accepted as proposed for the exits from `disputed`

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R26, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R26: accept ADR-010 as proposed for the exits from disputed." |
| **Resolves** | OQ-54 |
| **Changes PRD text?** | No further PRD text beyond R9 (already on the change-control list). |

## 1. Context

*Proposal (ADR-010 §3).* `disputed` → `completed` (actor: creator) and `disputed` → `completed_unacknowledged` (actor: founder), each writing a signed receipt. *Open decision (OQ-54).* destinations, actors, windows and whether the dispute count survives resolution.

## 2. Decision

*Approved decision.* The ADR-010 proposal stands as written: `disputed` → `completed` by the creator, and `disputed` → `completed_unacknowledged` by the founder, each with a signed receipt. ADR-010's status changes from "awaiting confirmation" to confirmed.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Other destinations | none were ruled. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- QA writes the matrix and Backend the two transitions.
- Still not specified: windows, the `payment_confirmations.kind` value for "resolved", and whether the dispute count survives (kept open on OQ-54's remainder).

## 6. Risks

Two exits with different actors can both be attempted. Mitigation: the state machine allows only one first.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R26) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
