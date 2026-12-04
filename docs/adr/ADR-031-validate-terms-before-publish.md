# ADR-031: The stricter validateTerms is live before any offer is published

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R30, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R30: the stricter validateTerms must be live before any offer is published." |
| **Resolves** | ADR-011 consequence (R10) |
| **Changes PRD text?** | No (R10 is already on the change-control list). |

## 1. Context

*Approved decision (ADR-011, R10).* `validateTerms` rejects bonus tiers whose amounts decrease. *Open (ADR-011).* No accepted terms may exist that the stricter check would reject.

## 2. Decision

*Approved decision.* The stricter `validateTerms` (non-decreasing tier amounts) is merged and active before the first offer can be published. No offer is published under the looser check.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Tighten later with a data migration | accepted terms could already break the new rule. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Release gate item: no publish path opens until the stricter check is live.
- Backend's R10 work (PR #41) is a prerequisite.

## 6. Risks

A deploy ordering mistake publishes an offer first. Mitigation: the release gate lists it.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R30) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
