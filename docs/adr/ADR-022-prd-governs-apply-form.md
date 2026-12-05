# ADR-022: The PRD governs apply-form fields and behaviour; FES-001 governs styling and copy

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R21, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R21: the PRD governs apply-form fields and behaviour, including the 18+ checkbox. FES-001 governs styling and copy." |
| **Resolves** | Frontend question in PR #45: FES §17.2 (four fields) versus PRD US-04 (more fields, 18+ checkbox) |
| **Changes PRD text?** | No. Applies the existing precedence (PRD D-38) to this screen. |

## 1. Context

*Requirement.* PRD US-04 lists more fields than FES §17.2 and requires an 18+ attestation. *Requirement.* FES §17.2 lists four fields. *Existing implementation.* Frontend followed FES and left the checkbox out (PR #45). OQ-17 notes no FES screen collects `adult_attested_at`.

## 2. Decision

*Approved decision.* The apply form has the fields and behaviour the PRD requires, including the 18+ checkbox. FES-001 decides how they look and what the labels say. Frontend aligns PR #45 (and the sample data) to the PRD.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Keep four fields and add the checkbox later | the PRD gate (adult attestation) would be skipped. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Frontend adds the missing fields and the checkbox; the FES screen spec is amended by proposal.
- Backend's apply endpoint already follows the PRD fields.
- Closes the `adult_attested_at` part of OQ-17 for the apply path.

## 6. Risks

FES screen spec and implementation diverge until the founder amends FES-001.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R21) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
