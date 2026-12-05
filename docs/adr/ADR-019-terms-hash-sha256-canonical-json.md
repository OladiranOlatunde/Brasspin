# ADR-019: Terms hash is SHA-256 over canonical JSON, one shared module

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R18, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R18: terms hash is SHA-256 over canonical JSON, using one shared canonical module." |
| **Resolves** | Gap: the PRD defines `terms_hash` but no algorithm |
| **Changes PRD text?** | No. Fills a gap; no PRD wording conflicts. The founder may record the algorithm in the PRD through change control. |

## 1. Context

*Requirement.* PRD `deals.terms_hash text not null` (line 2406) and the accept response `terms_hash: "sha256..."` name the field and a SHA-256 hex form but no canonicalisation. *Existing implementation.* PR #46 has `canonical-json.ts`; PR #41 has `settlement/canonical.ts`. They duplicate each other.

## 2. Decision

*Approved decision.* `terms_hash` is the SHA-256 of the canonical JSON of the terms snapshot. There is exactly one canonical-JSON module. Every caller (accept, settlement receipts, statement hashing) imports it. The duplicate is removed.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Two modules that happen to agree | they drift, and a drift changes every stored hash. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Backend reconciles the two modules into one, in the settlement-owned location or `src/lib`, and re-exports.
- Any change to canonical rules is a change to every future hash; it needs a version tag (open: OQ-62).
- QA adds a stability test over fixed vectors.

## 6. Risks

A silent change to key ordering or number formatting breaks verification of old deals. Mitigation: fixed test vectors.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R18) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
