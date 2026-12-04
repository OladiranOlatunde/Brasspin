# ADR-008: ADRs live in `docs/adr/`; open questions stay in `docs/architecture/open-questions.md`

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R7, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R7 (OQ-27): ADRs in docs/adr/. Open questions stay in docs/architecture/open-questions.md. Founder amends AGENTS.md to match." |
| **Resolves** | OQ-27 |
| **Changes PRD text?** | No. PRD §1.5 already says `/docs/adr/`. PRD mentions of `OPEN_QUESTIONS.md` (§1.4 and others) now point to a different file. |

## 1. Context

*Requirement.* `AGENTS.md` §2 and §13, PRD §1.5 and the Architect agent's permissions (`docs/adr/**`) put ADRs in `docs/adr/`. `ADR-001-stack.md` was written in `docs/architecture/` because the original brief said so. `AGENTS.md` §2, §13, `CLAUDE.md`, the role prompts and PRD §1.4 name `docs/OPEN_QUESTIONS.md`, which does not exist. The working list is `docs/architecture/open-questions.md`.

## 2. Decision

*Approved decision.*

1. ADRs live in `docs/adr/`, numbered `ADR-NNN-slug.md`. `ADR-001-stack.md` was moved there in the PR that records this ruling.
2. The open-questions list stays at `docs/architecture/open-questions.md`. It is the single list.
3. The founder amends `AGENTS.md` to match. The Architect does not edit it.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Move the list to `docs/OPEN_QUESTIONS.md` | Founder chose to keep it where it is |
| Keep ADRs in `docs/architecture/` | Contradicts PRD §1.5 and `AGENTS.md` |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Founder-owned text that still names `docs/OPEN_QUESTIONS.md`: `AGENTS.md` §2 (two places) and §13; `CLAUDE.md` lines 13 and 32; `docs/agents/ROLE_PROMPTS.md` lines 14, 18, 52, 173, 182; PRD §1.4, §10.2 tree and Appendix C text. Each must change, or every agent that follows the preamble will look for a file that does not hold the list.
- `docs/adr/README.md` is the ADR index.
- *Tension with R8.* See ADR-009: R8 asks for an `OPEN_QUESTIONS.md` stub. It must not become a second list.

## 6. Risks

| Risk | Note |
|---|---|
| Until `AGENTS.md` is amended, agents read the wrong path | ADR-009 stub points to the real file |
| Links to the old ADR-001 path break | Searched on main: only prose mentions, no links |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R7) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
