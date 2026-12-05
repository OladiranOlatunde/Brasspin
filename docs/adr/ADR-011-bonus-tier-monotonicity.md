# ADR-011: Bonus tiers must have strictly increasing thresholds and non-decreasing amounts

| | |
|---|---|
| **Status** | **Accepted as a decision.** Founder ruling R10, 3 December 2026. **PRD Appendix E does not yet say this. PRD §1.5 change control was approved on 4 December 2026 (R31, [ADR-032](ADR-032-prd-change-control-approved.md)); the PRD edit itself is not yet made. R30 ([ADR-031](ADR-031-validate-terms-before-publish.md)) requires it live before any offer is published.** |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R10 (GAP-07): bonus tiers must have strictly increasing thresholds and non-decreasing amounts. validateTerms rejects anything else." |
| **Resolves** | GAP-07 (recorded in `tests/settlement/settlement-spec.test.ts`; not an OQ entry) |
| **Changes PRD text?** | **Yes.** Appendix E `validateTerms` ("port it exactly"). §7.5.2 says "ascending" for the builder only. |

## 1. Context

*Requirement.* PRD Appendix E `validateTerms` checks that tier thresholds are strictly ascending. It does not check amounts. Tiers are non-cumulative: `tierAmount` returns the amount of the highest tier reached. With descending amounts, for example 100,000 views paying $200 and 250,000 views paying $100, more views pay less. That breaks PRD §10.7.1 rule 15 (monotonicity: more views, customers or revenue never lowers the total) and the property test built on it. QA recorded it as GAP-07.

*Existing implementation (verified).* `src/server/domain/terms.ts` ports Appendix E, including strictly ascending thresholds, and no amount check.

## 2. Decision

*Approved decision.* For every tiered ladder (`views`, `customers`, `revenue`), `validateTerms` rejects terms unless:

1. thresholds are strictly increasing (existing rule, restated), and
2. amounts are non-decreasing: `tiers[i].amountCents >= tiers[i-1].amountCents`. Equal amounts are allowed.

The per-conversion ladder has no tiers and is unaffected.

*Proposal (messages, following the existing wording):* `views.tiers amounts must be non-decreasing`, and the same for `customers` and `revenue`.

`validateTerms` stays the single implementation, used by the builder, the publish guard and settlement (`AGENTS.md` §4.3). The builder's inline ladder validation calls the same function.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Strictly increasing amounts | Founder chose non-decreasing, so flat tiers stay legal |
| Reject at settlement only | Terms are frozen at acceptance; rejection must happen before |
| Fix only in the builder UI | The browser is untrusted (`AGENTS.md` §4.4) |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: it makes the monotonicity invariant a property of the input, not just of the engine.

## 5. Consequences

- QA turns the GAP-07 `it.todo` into a real test and adds a property test over generated terms. The test helper already builds ascending thresholds with non-decreasing amounts.
- PRD Appendix E, the "14 reference tests" note and §7.5.2 need amendment.
- **Ordering risk.** The PRD runs `validateTerms` inside the settlement entry point. Terms frozen before this rule with descending amounts would fail there, and `AGENTS.md` §19 forbids changing accepted historical terms. No accepted terms are expected before the 15 December soft launch (unverified: no deployed environment was inspected). Backend must land this before any offer can be published. After launch, any further tightening needs a story for already-frozen terms.

## 6. Risks

| Risk | Note |
|---|---|
| A rule change after launch invalidates frozen terms | Land before the first publish |
| Builder and server messages drift | One function, one test |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R10). PRD change control pending | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
