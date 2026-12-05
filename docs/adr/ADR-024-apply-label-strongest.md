# ADR-024: The FES apply label uses "strongest", not "best"

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R23, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R23: FES apply label uses "strongest", not "best"." |
| **Resolves** | Frontend question in PR #45: the FES label contains a banned word |
| **Changes PRD text?** | No. FES-001 changes by proposal. |

## 1. Context

*Requirement.* FES-001 §17.2 label: "Show your best relevant work". *Requirement.* DR-12 and the shared banned-word test ban "best". *Existing implementation.* Frontend reworded it to "strongest" rather than loosen the test (PR #45).

## 2. Decision

*Approved decision.* The label reads "Show your strongest relevant work". The banned-word test is not loosened. FES-001 is amended to match.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Allow "best" in this label | loosens a gate for one string. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- FES-001 §17.2 changes by proposal.
- No test change.

## 6. Risks

None.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R23) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
