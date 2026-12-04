# ADR-021: Wrapper-mode links stay fail-closed; the wrapper page is built before launch

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R20, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R20: wrapper-mode links stay fail-closed. Frontend builds the wrapper page before launch." |
| **Resolves** | Backend question in PR #44: `/try/[code]` returns 501 for wrapper links |
| **Changes PRD text?** | No. |

## 1. Context

*Existing implementation.* PR #44 returns `501` for wrapper-mode links, the default `link_mode`, because no wrapper page exists. *Requirement.* PRD §7.4 and H7 describe the Launch Wrapper; EC-36 covers an unreachable destination.

## 2. Decision

*Approved decision.* A wrapper-mode link never falls back to a direct redirect, and no click is counted as a direct click. `/try/[code]` keeps returning `501` for wrapper links until the wrapper page ships. Frontend builds the wrapper page before launch.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Fall back to direct mode | wrapper deals would be counted as direct clicks and corrupt H7's comparison. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Wrapper deals do not work end to end until the page exists. This is a launch-gate item (see the release-gate checklist).
- Founders on wrapper mode see no click data in the meantime.

## 6. Risks

Launch with the default mode broken. Mitigation: the release gate lists the wrapper page as a blocker.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R20) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
