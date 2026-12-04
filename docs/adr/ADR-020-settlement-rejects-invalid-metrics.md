# ADR-020: Settlement engine rejects negative, fractional or NaN metrics

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R19, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R19: the settlement engine rejects negative, fractional or NaN metrics." |
| **Resolves** | Backend flag in PR #41 (GAP-11): the guard is stricter than Appendix E |
| **Changes PRD text?** | No. The guard is stricter than Appendix E; Appendix E can note it later. |

## 1. Context

*Existing implementation.* PR #41 throws on negative, fractional or NaN metrics. *Requirement.* PRD Appendix E does not specify metric validation. *Requirement.* PRD §10.7.1: money and counts are integers.

## 2. Decision

*Approved decision.* The engine rejects any metric that is negative, fractional or `NaN` instead of computing a statement from it. The rejection is an error the caller handles; it never produces a partial statement.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Clamp or round bad metrics | hides ingest bugs and silently changes money. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Callers must validate or reject ingest data before it reaches the engine.
- QA covers each bad value with a test and a property test.
- `Infinity` and values outside the safe-integer range are not named in the ruling (open: OQ-63).

## 6. Risks

A bad metric blocks a settlement until fixed. Accepted: failing closed is the point.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R19) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
