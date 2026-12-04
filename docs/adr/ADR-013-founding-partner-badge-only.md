# ADR-013: The Founding Partner perk is the badge only

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R12, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R12: Founding Partner perk is the badge only. No implied priority." |
| **Resolves** | PRD open item O-15 (default was "a badge and priority in the digest"). Not an OQ entry |
| **Changes PRD text?** | Appendix C O-15 closes with a different answer from its default. Appendix J row 47 ("Built (light)") describes the perk. Founder updates both. |

## 1. Context

*Requirement.* PRD D-04 and §3.8: the first 30 founders get their first 30-day listing free and a Founding Partner badge. PRD O-15 set a default of "a badge and priority in the digest; no discounted reposts". FES-001 §16.3 says not to imply lifetime benefits, discounts or priority. `docs/launch/founding-30-offer.md` followed FES and logged the conflict.

## 2. Decision

*Approved decision.* The perk is the badge, plus the free first listing that D-04 already gives. Nothing implies priority.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Badge and priority in the digest (PRD O-15 default) | Founder ruled badge only |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: it matches the PRD guardrail "Founding Partner promises limited" and FES-001 §16.3, and it adds no ranking rule.

## 5. Consequences

- **No code may order, rank or weight anything by founding status.** That covers the board order, the creator alerts digest and search. `is_founding_listing` and `founding_partner_number` are display fields only. QA adds a test that the board order does not change when `is_founding_listing` changes (proposal).
- Content: the "Conflict to resolve" note in `docs/launch/founding-30-offer.md` is closed in favour of the existing copy. No copy may say or hint at priority, perks or status beyond the badge.
- The PRD decision "Founding Partner: no permanent pricing promises" (marked Adopted) is unaffected.

## 6. Risks

| Risk | Note |
|---|---|
| A digest or board query sorts by the founding flag "for goodwill" | The QA test above |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R12) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
