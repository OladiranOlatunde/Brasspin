# ADR-030: After the creator acknowledges a statement the founder cannot revise it

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R29, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R29: after the creator acknowledges a statement, the founder cannot revise it. Only a platform integrity correction can create a new version." |
| **Resolves** | OQ-39 (part); open point left by ADR-015 |
| **Changes PRD text?** | Not on the R31 list, but US-10, US-11, §10.5.5 and §10.6.2 wording needs checking against R14. Founder decides. |

## 1. Context

*Approved decision (ADR-015, R14).* Statement versions are sequential with no cap. *Open (ADR-015).* whether a founder can revise after the creator has acknowledged.

## 2. Decision

*Approved decision.* Once the creator acknowledges a statement version, the founder cannot revise it. A new version after that point can only come from a platform integrity correction.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Let the founder revise after acknowledgement | the creator's acknowledgement would not mean anything. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- The revise endpoint rejects founder revisions after acknowledgement.
- "Platform integrity correction" is not defined: who triggers it, how it is audited, what the creator sees (open: OQ-59).

## 6. Risks

Without a defined correction path, a genuine error after acknowledgement has no remedy. Mitigation: OQ-59.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R29) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
