# ADR-028: Switch off the hourly reachability check (tick T19) at launch

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R27, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R27: switch off the hourly reachability check (tick T19) at launch." |
| **Resolves** | OQ-53 |
| **Changes PRD text?** | Not on the R31 list, but PRD §10.11 T19 and EC-36 need amendment. Founder decides whether this goes through change control. |

## 1. Context

*Requirement.* PRD §10.11 T19: hourly destination reachability checks (warn only). EC-36 says T19 alerts the founder. *Approved decision (ADR-005, R4).* No product URL fetch at launch.

## 2. Decision

*Approved decision.* Tick T19 is off at launch. EC-36's alert and the "Temporarily unavailable" state that depend on it are not built at launch. IR-20 evaluation, which shares the tick, is not part of this ruling.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Keep T19 and fetch a user-derived URL with no SSRF design | forbidden by R4. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Wrapper destinations that go down produce no founder alert.
- PRD T19 and EC-36 need editing to match.
- T19 can return once an SSRF design is approved (O-19 and OQ-19).

## 6. Risks

A dead destination goes unnoticed. Accepted for launch; revisit after the SSRF design.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R27) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
