# ADR-002: Source layout is `src/` as in FES-001 §5

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R1, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R1 (OQ-01 to 04, 30): use the src/ layout from FES-001. Fix CODEOWNERS paths to match." |
| **Resolves** | OQ-01, OQ-02, OQ-03, OQ-04, OQ-30 |
| **Changes PRD text?** | Yes, wording only. PRD §10.2 and `AGENTS.md` §3 and §4.6 name root-level paths. Founder amends them (see `README.md`). No behaviour changes. |

Claim tags follow `AGENTS.md` §2.

## 1. Context

*Requirement.* The PRD (§10.2) and `AGENTS.md` §3 describe `/app`, `/lib/domain`, `/lib/services`, `/lib/config.ts`, `/db`, `/emails`, `/tests`. FES-001 §5 describes `src/` with `app`, `components`, `content`, `schemas`, `server`, `lib`, `hooks`, `styles`, `config`, plus `e2e/` at the root. The FES tree has no home for pure domain modules, emails, migrations or tests (OQ-01 to OQ-04). `.github/CODEOWNERS` pointed at `/src/lib/settlement/` and `/src/lib/money/`, which match neither document (OQ-30).

*Existing implementation (verified on `origin/main`, a56cde5).* Code already uses `src/`: `src/app`, `src/components`, `src/config/{brand,constants,env}.ts`, `src/db`, `src/auth`, `src/lib/money.ts`, `src/server/{domain,http,offers,policy}`, `src/styles`. Migrations are in `drizzle/` at the repository root (`drizzle.config.ts`). QA suites are in `tests/`. There is no `src/server/domain/settlement/` yet.

## 2. Decision

*Approved decision.* The source root is `src/`, following FES-001 §5. Where FES-001 is silent, the placement below applies. The basis column says where each placement comes from.

| Concern | Path | Basis |
|---|---|---|
| Routes | `src/app/` | FES §5; existing |
| C-xx constants | `src/config/constants.ts` | FES ER-09; existing. Replaces `/lib/config.ts` (PRD §10.3, `AGENTS.md` §3, §4.6) |
| Brand name | `src/config/brand.ts` | `AGENTS.md` brand rule; existing |
| Pure domain (settlement, states, integrity, validation) | `src/server/domain/` | FES §5 puts domain-facing server code under `server/`; existing (`states/`, `terms.ts`, `enums.ts`) |
| Settlement engine | `src/server/domain/settlement/` | *Proposal within R1.* Not yet on main. ADR-006 and CODEOWNERS key on this path |
| I/O adapters (db access, email, polar, storage, track) | `src/server/<area>/` | Existing pattern (`src/server/offers/repository.*.ts`). There is no `lib/services/` |
| Money formatting and parsing | `src/lib/money.ts` (a file) | FES §10.5; existing |
| Migrations | `drizzle/` at the repository root | `drizzle.config.ts`; CODEOWNERS; existing. Not `/db/migrations` |
| Cross-cutting QA suites | `tests/` | Existing |
| Unit and property tests | Next to the code, `*.test.ts` | Existing |
| End-to-end tests | `e2e/` | FES §5 |
| `cn()` helper | `src/lib/cn.ts` | FES §4.1 |
| Email templates (React Email) | `src/emails/` | *Proposal within R1.* FES has no home. Copy stays in the content layer |

`.github/CODEOWNERS` changes in this PR:

| Was | Now |
|---|---|
| `/src/lib/settlement/` | `/src/server/domain/settlement/` |
| `/src/lib/money/` | `/src/lib/money.ts` |
| `/drizzle/` | unchanged; already correct |

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Root-level `/app`, `/lib/domain`, `/lib/services`, `/db` (PRD §10.2) | Founder chose the FES `src/` layout. Main already uses `src/` |
| Keep both layouts | Duplicate constants and two import roots would let values drift (OQ-03) |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: main already uses `src/`, so the ruling removes the need to move code.

## 5. Consequences

- Import alias `@/*` maps to `./src/*` (already in `tsconfig.json`).
- `AGENTS.md` §3 "Layout" and §4.6, PRD §10.2 and the role prompts name paths that no longer apply. Founder amends them.
- `folder-structure.md` still says it "does not choose between" layouts. It is stale and needs a follow-up edit (outside this PR's scope).
- *Interaction with OQ-21 and FES ER-04.* FES ER-04 says `server/` carries `import "server-only"`. If the simulator imports the settlement engine into the client bundle (OQ-21), `src/server/domain/` must not carry that marker. OQ-21 stays open.
- CODEOWNERS has `* @OladiranOlatunde` on its first rule, so every path is already founder-owned and the specific lines are currently redundant. They matter if the wildcard is ever narrowed.

## 6. Risks

| Risk | Note |
|---|---|
| Code lands at a path CODEOWNERS does not match, so founder review is skipped for money code | Mitigated while `*` stays. Add a CI check that fails if the engine folder moves (proposal) |
| Drift from FES §5 already on main | See "Not decided" |

## 7. Not decided by this ruling

- `src/db/` and `src/auth/` sit outside `src/server/`, where FES §5 lists `db` and `auth`. Not moved. Logged as OQ-50.
- Copy lives in `src/components/copy/` on main; FES §8.4 says `src/content/`. Logged as OQ-50.
- `cn()` exists as `src/components/cn.ts` and `src/lib/utils.ts` on main; FES says `src/lib/cn.ts`. Logged as OQ-50.
- Money-critical files outside the CODEOWNERS lines, such as `src/server/domain/terms.ts` and `src/config/constants.ts`. Recommendation: add them. Not done, because the ruling covers path correctness only.

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R1) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
