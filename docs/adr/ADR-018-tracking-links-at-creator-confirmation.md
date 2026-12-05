# ADR-018: Tracking links are created at creator confirmation

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R17, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R17: links are created at creator confirmation (US-05, F-47). The PRD 10.6.3 accept-response example is amended: deliverables is []." |
| **Resolves** | PRD conflict found by Backend (PR #46): §10.6.3 accept example versus US-05 and F-47 |
| **Changes PRD text?** | **Yes.** PRD §10.6.3 accept example (change control approved in R31). |

## 1. Context

*Requirement.* US-05 and F-47: after the founder accepts, the deal waits in `awaiting_confirmation` and the creator confirms before work starts. *Requirement (conflicting).* PRD §10.6.3 (line 3018) shows the accept response returning `deliverables[].tracking_url`. *Existing implementation.* Backend followed US-05 in PR #46 and returns `deliverables: []`.

## 2. Decision

*Approved decision.* Tracking links are created when the creator confirms the terms, not when the founder accepts. The accept response returns `deliverables: []`. The PRD §10.6.3 example is amended to match. The confirm endpoint is where the links first appear.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Create links at accept (the PRD example as written) | a link would exist for terms the creator may let expire (72 h, C-53). |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Links never exist for a deal that expires unconfirmed, so no click or conversion can attach to unconfirmed terms.
- The confirm response must carry the links; its example in §10.6.3 needs the same edit.
- The creator must not receive a link before confirming.

## 6. Risks

Clients that read links from the accept response get an empty list. Mitigation: the PRD edit and a handler test.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R17) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
