# ADR-032: PRD change control is approved for R3, R6, R9, R10, R12, R14, R15, R17, R22 and R25

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R31, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R31: PRD change control is approved for R3, R6, R9, R10, R12, R14, R15, R17, R22, R25." |
| **Resolves** | The "PRD change control pending" status on ADR-004, ADR-007, ADR-011 and ADR-015 |
| **Changes PRD text?** | Records approval. The PRD edits themselves are made in a separate PR (`chore/prd-change-control`). |

## 1. Context

*Requirement.* PRD §1.5 and AGENTS.md: the PRD changes only through founder change control. *Existing state.* ADR-004, ADR-007, ADR-011 and ADR-015 say change control is pending; ADR-010, ADR-013 and ADR-016 touch PRD text.

## 2. Decision

*Approved decision.* The founder approves PRD change control for the ten rulings listed. Rulings that change PRD text but are not on the list (R18 if the algorithm is recorded, R27, R29, R30) still need a founder decision before the PRD changes.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Edit the PRD per ruling as each lands | the change log would be scattered. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- One PR edits the PRD for the ten rulings and adds a §1.5 change-log entry each.
- This ADR index marks those rulings as approved; PRD text is not changed until that PR merges.

## 6. Risks

A ruling is approved but its PRD text is still old for a while. Mitigation: the index lists the gap.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R31) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
