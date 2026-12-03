# ADR-006: Settlement engine folder is exempt from the cents-arithmetic lint rule

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R5, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R5 (OQ-20): exempt the settlement engine folder from the cents-arithmetic lint rule. Keep the rule elsewhere. QA tests that the folder is integer-only." |
| **Resolves** | OQ-20 |
| **Changes PRD text?** | No. FES-001 §9.5 needs amendment. |

## 1. Context

*Requirement.* FES-001 §9.5 forbids `parseFloat`, `toFixed` and arithmetic on identifiers matching `/(cents|amount|price|pay)/i` outside `lib/money.ts`. PRD Appendix E does integer arithmetic on such identifiers (`Math.floor((terms.baseCents * k) / terms.deliverablesTotal)`). The rule as written would flag the engine. `AGENTS.md` §11 forbids loosening a check to get green.

*Existing implementation (verified).* `eslint.config.mjs` on main only extends the Next presets. The FES rule is not wired yet. A separate AST check, `tests/invariants/float-money.test.ts`, already scans `src/` for float money (fractional literals, `parseFloat`/`toFixed`, unrounded division, `Math.round`/`Math.ceil` on money). It passes integer code with floor-wrapped division.

## 2. Decision

*Approved decision.*

1. The folder `src/server/domain/settlement/` (ADR-002) is exempt from the **arithmetic-on-money-identifiers clause** of the FES §9.5 rule, once that rule is added.
2. The rule applies unchanged everywhere else, including `src/server/domain/terms.ts`.
3. The exemption is narrow. In the folder, the `parseFloat` and `toFixed`/`toPrecision`/`toExponential` bans still apply.
4. QA proves the folder is integer-only (below).

*QA obligations (requirement of this ADR).*

| Test | Layer |
|---|---|
| Run the existing `findFloatMoney` analysis on every file in the folder with the `float-ok` escape disabled there | Static |
| fast-check property: for any valid terms and metrics, every line `cents`, `base_cents`, `bonus_cents`, `total_cents` and `excluded_would_add_cents` satisfies `Number.isSafeInteger` | Property |
| Negative test using the ESLint API: money arithmetic in a file outside the folder still fails the rule | Lint |
| The exemption glob matches only the settlement folder | Lint |

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Loosen the rule for everyone | Removes the guard from UI and API code |
| Move engine arithmetic into `lib/money.ts` helpers | Spreads the engine over two files and changes the Appendix E port |
| Per-line `eslint-disable` comments | Scattered, easy to copy elsewhere |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: the one module that must do cent arithmetic is isolated and covered by stronger tests, and the rule stays on everywhere else.

## 5. Consequences

- ESLint will not catch an accidental float inside the engine. The compensating controls are the QA tests above and founder review through CODEOWNERS (`/src/server/domain/settlement/`).
- Founder amends FES §9.5 wording. `AGENTS.md` §17 says "float money outside `lib/money.ts`", which targets floats and does not conflict.
- The rule is not yet in `eslint.config.mjs`. Whoever adds it writes the exemption in the same change.

## 6. Risks

| Risk | Note |
|---|---|
| Exemption glob drifts to cover more than the engine | The glob test above |
| Engine file placed outside the folder | CODEOWNERS and the invariants test would not match it. QA test asserts the engine entry point lives in the folder |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R5) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
