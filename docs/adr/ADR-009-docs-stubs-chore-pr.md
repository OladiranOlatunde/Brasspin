# ADR-009: Stub `STATUS.md`, `OPEN_QUESTIONS.md` and `HANDOVER.md` in a separate chore PR

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R8, 3 December 2026. **The stubs are not created by this PR.** |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R8 (OQ-32): create stubs for STATUS.md, OPEN_QUESTIONS.md and HANDOVER.md in a chore PR." |
| **Resolves** | OQ-32, in part |
| **Changes PRD text?** | No |

## 1. Context

*Requirement.* The role prompts and `CLAUDE.md` tell every agent to read `docs/STATUS.md`, `docs/OPEN_QUESTIONS.md` and the latest `docs/HANDOVER.md`. `AGENTS.md` §2 says to stop and report when a document is missing. None of the three exists on main (verified). Technical Documentation owns them (LANES).

## 2. Decision

*Approved decision.* A separate chore PR creates the three stubs. It is not part of the PR that records R1 to R16, because this PR is architecture documentation only.

*Proposal (Architect), for the chore PR:*

| File | Stub content |
|---|---|
| `docs/STATUS.md` | The status vocabulary from `AGENTS.md` §2 and a table of areas, every row `unverified`. No row claims anything is implemented |
| `docs/HANDOVER.md` | The entry template from `AGENTS.md` §13 and "No entries yet" |
| `docs/OPEN_QUESTIONS.md` | One paragraph pointing to `docs/architecture/open-questions.md`. No list of its own |

## 3. Conflict with R7, and a question

R7 keeps the open-questions list at `docs/architecture/open-questions.md`. R8 asks for `docs/OPEN_QUESTIONS.md`. Two lists would drift. **Recommendation: the stub is a pointer only.** Confirm, or say what else the stub should hold.

## 4. Alternatives considered

| Option | Why not |
|---|---|
| Put the stubs in this PR | Different owner (Technical Documentation), and the ruling says chore PR |
| Skip `OPEN_QUESTIONS.md` | Agents following the preamble would still stop |

## 5. Consequences

- Until the chore PR merges, OQ-32 stays open for these three files.
- `docs/components.md` is also missing and R8 does not name it. OQ-32 stays open for it.
- `docs/runbooks/` exists (content lane). `docs/adr/` now exists.

## 6. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R8) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
