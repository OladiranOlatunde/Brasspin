# ADR-007: Remove the "performance only" pay mode from V1; keep the minimum base fee

| | |
|---|---|
| **Status** | **Accepted as a decision.** Founder ruling R6, 3 December 2026. **PRD and FES text still describe the removed mode. PRD §1.5 change control was approved on 4 December 2026 (R31, [ADR-032](ADR-032-prd-change-control-approved.md)); the PRD edit itself is not yet made.** |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R6 (OQ-26): remove "performance only" pay mode from v1. Keep the minimum base fee." |
| **Resolves** | OQ-26 |
| **Changes PRD text?** | **Yes.** C-16, F-04, Appendix J row 35. FES-001 §15.3 and §14.5 also change. |

## 1. Context

*Requirement.* FES-001 §15.3 offers three pay modes, including "Performance only" (ladders, no base). PRD C-16 sets `MIN_BASE_CENTS` to 2500 "unless rev-share-only". PRD F-04 lists a "Rev-share-only" label ("No guaranteed base pay") and Appendix J row 35 marks it Built. `AGENTS.md` §5 lists "rev-share-only defaults" as a V1 non-goal and §19 forbids removing base protection.

*Existing implementation (verified).* `src/config/constants.ts` already enforces `MIN_BASE_CENTS` for every offer and says why. `src/components/copy/offer-builder.ts:105` still carries `ob.err.pay.min`: "Flat pay starts at $25. For less, use performance only."

## 2. Decision

*Approved decision.*

1. V1 has two pay modes: **Flat fee** and **Flat + bonus**. "Performance only" is removed.
2. Every offer has `baseCents >= MIN_BASE_CENTS` (C-16, 2500). There is no exemption.
3. `validateTerms` rejects a lower base with `validation_error`, field `terms.baseCents`, rule `min`, message "Base pay must be at least $25." (the PRD §10.6.1 example).
4. A bonus ladder never replaces the base. It adds to it, under the existing caps.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Keep the mode and allow `baseCents = 0` | Contradicts the V1 non-goal and base protection |
| Keep the mode with a lower minimum | Founder chose to keep the minimum as is |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: it resolves the PRD, FES and `AGENTS.md` disagreement toward `AGENTS.md` and the code on main.

## 5. Consequences

Removed or changed text (the founder or the content and frontend lanes apply it; this PR edits none of it):

| Where | Change |
|---|---|
| PRD C-16 | Drop "Unless rev-share-only" |
| PRD F-04 | Drop the "Rev-share-only" label |
| PRD Appendix J row 35 | Withdraw ("Built" is no longer true) |
| FES-001 §15.3 | Two-way toggle: Flat fee, Flat + bonus. Remove the Performance only row and its helper text |
| FES-001 `ob.err.pay.min` | Remove "For less, use performance only." (also in `src/components/copy/offer-builder.ts`) |
| FES-001 §14.5 C-2 pay-preference chip "Performance only" | Conflicts. The field is hidden until F-49 is approved; F-49 is not approved. Flag to the founder when F-49 is considered |

- `src/config/constants.ts` comment on C-16 needs updating (Backend).
- QA reviews settlement fixtures for any case with a base below 2500 that assumed the removed mode.
- `deliverable_type = affiliate` also needs a base, because R6 as written has no exemption. A commission-only affiliate deal is not offered in V1. Confirm that was the intent.
- `ugc_production` is unchanged: base is for the approved asset and is never gated (D-34).

## 6. Risks

| Risk | Note |
|---|---|
| Fewer founders can offer pure performance deals | Intended by the ruling |
| An old copy string survives | QA grep for "performance only" in `src/` and `content` |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R6). PRD change control pending | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
