# ADR-029: docs/OPEN_QUESTIONS.md is a one-line pointer

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R28, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R28: docs/OPEN_QUESTIONS.md is a one-line pointer." |
| **Resolves** | OQ-55 |
| **Changes PRD text?** | No. `AGENTS.md` and role prompts need amending (founder-owned). |

## 1. Context

*Approved decision (ADR-008, R7).* The single list lives in `docs/architecture/open-questions.md`. *Approved decision (ADR-009, R8).* A `docs/OPEN_QUESTIONS.md` stub is created. *Open (OQ-55).* The two could drift.

## 2. Decision

*Approved decision.* `docs/OPEN_QUESTIONS.md` contains one line pointing at `docs/architecture/open-questions.md`, and nothing else.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| A full second list | drifts. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- The stub is created in the chore PR with the other two R8 stubs.
- Founder amends `AGENTS.md` §2 and §13 (and `CLAUDE.md`, role prompts) to name the real location.

## 6. Risks

None.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R28) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
