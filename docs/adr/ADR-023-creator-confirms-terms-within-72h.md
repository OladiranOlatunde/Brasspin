# ADR-023: The creator confirms terms within 72 hours; the published offer is the founder's agreement

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R22, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R22: the creator confirms terms within 72 hours (PRD 10.5.3). The founder's agreement is the published offer. FES copy is amended by proposal." |
| **Resolves** | Frontend question in PR #45/#47/#49: FES says both sides confirm; PRD §10.5.3 says the creator confirms within 72 h |
| **Changes PRD text?** | **Yes.** PRD F-47 wording ("mutual") and related copy (change control approved in R31). |

## 1. Context

*Requirement.* PRD §10.5.3 (line 2866): accepted application → `awaiting_confirmation` → creator confirms within 72 h (C-53) → `active`. *Requirement (conflicting).* F-47 is titled "Mutual terms confirmation" and FES copy says both sides confirm. *Existing implementation.* The dashboards use the PRD reading for who acts and the FES sentence for copy.

## 2. Decision

*Approved decision.* Only the creator confirms, within 72 hours. The founder's agreement is the published offer: publishing is the founder's consent to its terms. FES copy that says both sides confirm is amended by proposal.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Two-sided confirmation step | adds a founder action the PRD state machine does not have. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- No founder confirmation step or state is added.
- F-47's name and the copy that says "both" are changed by proposal.
- Frontend aligns the dashboards' copy to the PRD reading.

## 6. Risks

Founders may expect a confirmation step. Mitigation: clear copy that publishing is their agreement.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R22) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
