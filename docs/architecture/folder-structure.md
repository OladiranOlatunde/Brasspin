# Folder structure and ownership

**Status:** Refreshed 4 December 2026 for founder ruling R1 (ADR-002) and the later rulings that touch folders. The layout of record is the `src/` tree of FES-001 §5, as amended by ADR-002. Section 1.1 compares it with the tree on `origin/main` as read on 4 December 2026; that comparison is verified by listing the folders, nothing was built or run.
**Sources:** FES-001 §5, §5.1, §5.2.1; `docs/agents/ROLE_PROMPTS.md` ownership table and role prompts; `AGENTS.md` §3; `.github/CODEOWNERS`.

**Resolved by R1 (ADR-002).** The source root is `src/`, following FES-001 §5. The root-level layout in PRD §10.2, `AGENTS.md` §3 and the role prompts (`/app`, `/lib/domain`, `/lib/services`, `/db`, `/emails`, `/tests`) is superseded; the founder amends those documents. Section 5 maps each of those paths to where it lives now. Open placement questions that remain are OQ-50 (drift on main) and OQ-31 (folders with no owner).

Ownership tags used in the tables:

- **Stated**: a role prompt or `AGENTS.md` names this owner for this area.
- **Derived**: the role's stated mission or "Owns" list covers it, but the folder is not named.
- **Unassigned**: no document assigns it. The entry shows who is closest, marked as a proposal. It is not a decision. See OQ-31.

## 1. Layout of record (FES-001 §5)

```text
src/
  app/                       # Next.js routes only. Thin: compose, don't implement.
    (marketing)/             # /, /formats, /roi, legal  - static/ISR, no auth
    (public)/                # /offers, /offers/[slug], /c/[handle], /s/[slug], /r/[id]
    (app)/                   # authenticated shell: creator + founder
      creator/...            # S-11 and creator deal screens
      founder/...            # S-08 and founder screens
    try/[code]/              # S-22 link page - edge runtime, own minimal layout
    claim/[token]/           # S-31
    api/                     # route handlers (cron tick, webhooks, upload sign)
    manifest.ts  sw.ts  layout.tsx  globals.css
  components/
    ui/                      # shadcn primitives (Button, Input, Sheet...) - lightly customised
    kit/                     # Brasspin components built on ui/: Money, StatusChip, EvidenceLabel,
                             #   OfferCard, LadderTable, StatementLine, ProgressMeter, StepShell...
    shell/                   # AppShell, BottomTabs, Sidebar, CommandPalette, InstallPrompt
    flows/                   # multi-step flows: onboarding/, offer-builder/, apply/, paywall/
    icons/
  content/                   # all user-facing copy, typed, keyed by ID (FES 8.4)
  schemas/                   # Zod schemas (shared client/server)
  server/                    # server-only: db, actions, queries, settlement import, auth
  lib/                       # pure utilities: cn, money, dates, urls, a11y, analytics
  hooks/                     # client hooks
  styles/                    # tokens.css, base.css (only two CSS files besides globals.css)
  config/                    # brand.ts, constants.ts (mirrors PRD C-xx), feature-flags.ts
e2e/                         # Playwright
.storybook/
docs/components.md           # the component registry (FES 9.1) - generated + hand-annotated
```

Further FES detail on the same tree:

- `src/content/` (FES §8.4): `brand.ts`, `common.ts`, `onboarding.ts`, `offer-builder.ts`, `paywall.ts`, `link-page.ts`, `apply.ts`, `statement.ts`, `receipt.ts`, `results.ts`, `empty-states.ts`, `emails.ts`, `legal-summaries.ts`.
- `src/lib/` (FES §10.5), the complete V1 list: `cn.ts`, `money.ts`, `dates.ts`, `urls.ts`, `slug.ts`, `a11y.ts`, `analytics.ts`, `clipboard.ts`, `format-copy.ts`, `env.ts`, `result.ts`, `format.ts`, `device.ts`.
- `src/schemas/` (FES §4.2): one Zod schema per form, shared with the server action that receives it.
- `src/components/ui/` holds shadcn components copied in; `src/components/icons/` holds registered custom SVGs.

### 1.1 What is on `origin/main` against this layout (4 December 2026)

Read by listing the folders. "Planned" is FES-001 §5 as amended by ADR-002. Drift is tracked in OQ-50.

| Area | Planned | On main | Note |
|---|---|---|---|
| Source root | `src/` | `src/` | Matches (R1) |
| Routes | `src/app/` with `(marketing)`, `(public)`, `(app)/creator`, `(app)/founder`, `try/[code]`, `claim/[token]`, `api/` | `(app)`, `(flow)`, `(marketing)`, `(public)`, `api/v1/{auth,offers,startups}`, `try/[code]/{route.ts,go}` | `(flow)` is not in the FES tree. `claim/[token]` does not exist yet |
| User-facing copy | `src/content/` (FES §8.4) | `src/components/copy/` | Different name and place. ER-18 and the copy tests assume the content layer |
| Client hooks | `src/hooks/` | `src/components/hooks/` | Different place |
| Zod schemas | `src/schemas/` (ADR-003 says handlers validate with the shared schema there) | none | Input schemas live in `src/server/domain/*-input.ts` |
| Server code | `src/server/` (`db`, `actions`, `queries`, settlement import, `auth`) | `src/server/{domain,http,offers,policy,startups,tracking}` | Matches the R1 pattern `src/server/<area>/`; `actions` is not used (R2) |
| Auth | `src/server/auth` | `src/auth/` | Top level, not under `server/` |
| Database | `src/server/db` | `src/db/` (`client.ts`, `columns.ts`, `schema/`) | Top level, not under `server/`. ADR-002 names `src/server/<area>/` for adapters but does not name `src/db/` |
| Pure domain | `src/server/domain/` (R1) | `src/server/domain/` with `settlement/`, `states/`, `tracking/`, `terms.ts`, `enums.ts` | Matches. Settlement engine is on main (`compute.ts`, `canonical.ts`, `guard.ts`, `ladders.ts`, `metrics.ts`, `index.ts`) |
| `cn()` helper | `src/lib/cn.ts` (R1) | `src/components/cn.ts` and `src/lib/utils.ts` | Neither is the R1 path |
| Money | `src/lib/money.ts` | `src/lib/money.ts`, plus `src/components/money/currency.ts` | Two places; the helper exports in `lib/money.ts` are the ones the lint rule exempts |
| Config | `src/config/{brand,constants,feature-flags}.ts` | those three plus `env.ts` | Matches |
| Components | `ui`, `kit`, `shell`, `flows`, `icons` | those five, plus `copy`, `dashboard`, `hooks`, `money`, `offers`, `status` | Six extra folders |
| Styles | `src/styles/{tokens,base}.css` | same | Matches |
| Emails | `src/emails/` (ADR-002 proposal) | none | Not created |
| Migrations | `drizzle/` | `drizzle/` | Matches |
| Tests | colocated, `tests/`, `e2e/` | colocated, `tests/{invariants,security,settlement,state-machine}`, `e2e/` | Matches |

## 2. Module rules (FES-001 §5.1, §5.2.2)

| ID | Rule |
|---|---|
| ER-02 | `app/` files contain routing, data loading and composition only. No business logic. No styling beyond layout classes |
| ER-03 | Dependencies point down: `app -> flows -> kit -> ui -> lib`. `ui` never imports from `kit`, `flows` or `server`. `kit` never imports from `flows`. Enforced by ESLint `import/no-restricted-paths` |
| ER-04 | `server/` carries `import "server-only"`. Client components never import it. (Not checked on main in this refresh) |
| ER-05 | One component per file. Filename is the component name in kebab-case. Named export. No default exports except Next route files |
| ER-06 | Props use a named `type`. No `any`. No non-null `!` without a comment |
| ER-07 | Every `flows/*` module exposes a Zod schema, a step config array and a client `Flow` component. **Amended by R2 (ADR-003): no server action.** The mutation is a REST handler under `src/app/api/v1/` |
| ER-08 | Money, dates and URLs are formatted only through `lib/money.ts`, `lib/dates.ts`, `lib/urls.ts` |
| ER-09 | PRD constants (C-xx) come from `config/constants.ts`. The UI never hard-codes `39`, `30`, `0.15` and so on |
| ER-10 | Feature flags are read through `config/feature-flags.ts`. The UI hides features whose flag is off; it does not disable them with a tooltip |
| ER-11, ER-12 | Server Component by default. `"use client"` only on the smallest interactive leaf. A page is never a client component |
| ER-13 | Data is fetched in server components. No `useEffect` data fetching |
| ER-14 | **Superseded by R2 (ADR-003).** Every mutation is a REST route handler under `src/app/api/v1/`, validated by the shared Zod schema, using the PRD §10.6.1 conventions. Client forms submit with `fetch` through a TanStack Query mutation |
| ER-16 | Every `(app)` route segment has `loading.tsx` and `error.tsx`. Public routes have `not-found.tsx` |
| ER-18 | A component with a user-facing string literal fails lint. Copy comes from `content/` |

Rendering by route (FES §5.2.1):

| Route group | Strategy |
|---|---|
| `/`, `/formats`, `/roi`, legal | Static with on-demand revalidation |
| `/offers` | ISR, revalidate 60 s, client filter via `nuqs` |
| `/offers/[slug]`, `/c/[handle]`, `/s/[slug]`, `/r/[id]` | ISR with tag revalidation (see OQ-08 for `/r/[id]`) |
| `/try/[code]` | Edge runtime, short cache, minimal JS (see OQ-07) |
| `(app)/*` | Dynamic server rendering with streaming |
| Checkout return | Client component polling via TanStack Query (route not in the tree; OQ-09, OQ-24) |

`AGENTS.md` §4 adds that the same rules hold at the architecture level: domain logic is pure and has one implementation, state changes go only through named transition functions, and every consequential rule is enforced on the server and in the database, not in the browser.

## 3. Ownership of the FES `src/` tree

Merge rule (role prompts): a PR merges only after the builder's implementation report, QA/Security sign-off, Architect approval, and Designer sign-off if it changes UI. Founder approval is needed for anything in `AGENTS.md` §18. Builders never approve their own PR. **The Architect reviews boundary compliance (ER-02, ER-03, ER-04) on every PR.**

| Folder | Contents | Owner | Others may | Basis |
|---|---|---|---|---|
| `src/app/` (routing and composition) | Route files, layouts | **Frontend** | Backend reviews data loading; Architect reviews boundaries | Derived |
| `src/app/(marketing)/` | Landing, `/formats`, `/roi`, legal | **Frontend** | Growth & Content supplies copy via `content/` | Derived |
| `src/app/(public)/` | Board, offer page, `/c`, `/s`, `/r` | **Frontend** (board and offer pages are named) | Designer signs off visuals; Backend owns data rules | Stated for board and offer pages; derived for the rest |
| `src/app/(app)/creator/`, `(app)/founder/` | Authenticated screens: onboarding, builder, paywall, Deal Room, statement, receipt | **Frontend** | Backend supplies actions and data | Stated |
| `src/app/try/[code]/` | Link page and redirect | **Split.** Backend owns the redirect, telemetry and bot filter. Frontend owns the page UI | | Stated in both role prompts; one folder, two owners (OQ-07, OQ-31) |
| `src/app/claim/[token]/` | Seeded-draft claim page (S-31) | **Frontend** for UI. **Backend** for the claim API and token handling | | Derived |
| `src/app/api/` | Route handlers: cron tick, webhooks, upload sign | **Backend** | QA reviews; Architect reviews | Stated (`/app/api/*`, webhooks, tick) |
| `src/app/manifest.ts`, `sw.ts` | PWA manifest and Serwist service worker | **Frontend** | | Stated (PWA) |
| `src/app/layout.tsx`, `globals.css` | Root layout and global CSS | **Frontend** | Designer reviews tokens usage | Derived |
| `src/components/ui/` | shadcn primitives | **Frontend** | Designer signs off; Technical Documentation checks the registry | Stated |
| `src/components/kit/` | Brasspin components | **Frontend** | Same | Stated |
| `src/components/shell/` | App shell, tabs, sidebar, command palette, install prompt | **Frontend** | Same | Stated |
| `src/components/flows/` | Onboarding, offer builder, apply, paywall | **Frontend** | Backend owns the server action each flow calls (OQ-31) | Stated for UI; ER-07 puts a server action inside each flow |
| `src/components/icons/` | Registered custom SVG icons | **Frontend** | Designer supplies brand marks (`public/brand/*`) | Derived |
| `src/content/` | All user-facing copy, keyed by ID | **Growth & Content** | Frontend wires it in. Counsel-sensitive copy is flagged, never self-approved | Stated |
| `src/schemas/` | Shared client/server Zod schemas | **Unassigned.** Closest: Frontend (form schemas) and Backend (domain Terms schema) | | Unassigned (OQ-31) |
| `src/server/` | `db`, `actions`, `queries`, settlement import, `auth` | **Backend** | Architect reviews; QA reviews | Derived. Role prompts name db, services, domain, auth, APIs |
| `src/lib/` (UI utilities: `cn`, `dates`, `urls`, `a11y`, `analytics`, `clipboard`, `format-copy`, `format`, `device`, `slug`) | Pure utilities | **Frontend** | Backend may use pure ones | Derived |
| `src/lib/money.ts`, `src/lib/result.ts`, `src/lib/env.ts` | Money formatting and parsing, `Result`, env validation | **Unassigned.** Closest: Backend for `money.ts` (money correctness), Architect for `env.ts` | | Unassigned (OQ-20, OQ-30, OQ-31). `CODEOWNERS` routes `/src/lib/money/` to the founder |
| `src/hooks/` | Client hooks | **Frontend** | | Derived |
| `src/styles/` | `tokens.css`, `base.css` | **Frontend** implements | **Designer** reviews and signs off against FES §6 to §8 | Stated |
| `src/config/brand.ts` | Product name, one place | **Architect** (scaffold) | Designer and Growth consume it. A rename is a one-line change | Derived (`AGENTS.md` brand rule; Architect owns scaffold and `config`) |
| `src/config/constants.ts` | Mirrors PRD C-xx | **Architect** | Values change only with founder approval | Stated for the C-xx constants (path differs, OQ-03) |
| `src/config/feature-flags.ts` | Flags | **Architect** (scaffold) | Backend and Frontend read flags | Derived (OQ-43) |
| `e2e/` | Playwright | **QA / Security** | Builders add tests for their own slices | Stated |
| `.storybook/` | Component catalogue | **Frontend** | Technical Documentation checks registry hygiene | Derived |
| `docs/components.md` | Component registry | **Technical Documentation** (hygiene) | **Frontend** adds an entry with every new component | Stated |

Outside `src/`, for completeness:

| Path | Owner | Basis |
|---|---|---|
| `public/brand/*` (mark SVG, icons, OG and share-card templates) | **Designer** | Stated |
| `.github/` and CI pipeline | **Architect** (founder is `CODEOWNER`) | Stated |
| `docs/architecture/`, `docs/adr/` content | **Architect** | Stated (ADRs). Formatting and index belong to Technical Documentation |
| `docs/STATUS.md`, `HANDOVER.md`, `OPEN_QUESTIONS.md`, docs index | **Technical Documentation** | Stated |
| `docs/growth/` | **Growth & Content** | Stated |
| `docs/runbooks/` | **Architect** (secrets rotation, monitoring, backups) | Derived |
| `docs/agents/`, `AGENTS.md`, `CLAUDE.md` | **Founder** (`CODEOWNERS`). Technical Documentation checks consistency | Stated |

### 3.1 Operative lane ownership today (`docs/LANES.md`)

The tables above come from the role prompts. The edit permissions the agents actually run under are in `.opencode/agents/*.md`, with `docs/LANES.md` as the human-readable summary (it has not been updated for PR 50). Where they differ from the tables above, the lane file governs what an agent may edit, and the role-prompt table describes review responsibility.

| Path on main | Lane that may edit it | Note |
|---|---|---|
| `src/server/`, `src/db/`, `src/lib/`, `src/auth/`, `src/app/api/`, `drizzle/`, `package.json`, `pnpm-lock.yaml`, `src/config/constants.ts`, `src/config/env.ts` | backend | |
| `src/app/` except `api` and `try/`; `src/components/`; `src/styles/`; `public/`; `src/config/feature-flags.ts` | frontend | `.opencode/agents/frontend.md` denies `src/app/try/**` since PR 50 |
| `src/app/try/**` | backend (PR 50). `docs/LANES.md` still says frontend owns `src/app/` except `api` | **Conflict with R20 (ADR-021):** the founder ruled that Frontend builds the wrapper page, and that page is a route under `try/`. As configured, the frontend agent cannot edit it. Decide: allow frontend on the page file only, or have backend own it. OQ-07 and OQ-31 stay open |
| `tests/`, `e2e/`, `playwright.config.ts`, `vitest.config.mts` (the lane file also still lists the non-existent `vitest.config.ts`) | qa | `.mts` allowed since PR 50 |
| `docs/architecture/`, `docs/adr/` | architect | |
| `docs/launch/`, `docs/runbooks/`, `docs/help/` | content | |
| `eslint.config.mjs`, `next.config.ts`, `.github/`, `AGENTS.md`, `CLAUDE.md`, `.opencode/` | no lane (founder) | `CODEOWNERS` marks `.github/`, `AGENTS.md`, `CLAUDE.md`, `opencode.json`, `.opencode/`, the settlement folder, `src/lib/money.ts` and `drizzle/` |
| `src/components/copy/` | frontend (it is under `src/components/`) | FES §8.4 says Growth & Content owns copy. The content lane edits `docs/` only, so no agent holds both |

## 4. Review responsibilities across all folders

| Role | Reviews |
|---|---|
| Architect | Module boundaries, no duplicate logic, no second settlement implementation, migrations append-only, config not literals, flags have on/off tests |
| QA / Security | Every PR: findings ranked with evidence, verdict APPROVE or BLOCK. Owns tests, cross-tenant suite, a11y and performance gates |
| Designer | Every UI PR: written sign-off or a numbered defect list |
| Technical Documentation | After each merged PR: STATUS and registry updated; report matches diff |

## 5. Paths required elsewhere, and where R1 puts them

Resolved by R1 (ADR-002). The "Now" column is the placement; "On main" says whether it exists.

| Path in PRD, `AGENTS.md` or role prompts | Now | On main | Owner stated by role prompts |
|---|---|---|---|
| `/lib/domain/settlement`, `states`, `integrity`, `validation` | `src/server/domain/` (`settlement/`, `states/`, `terms.ts`; `tracking/` is extra) | `settlement`, `states`, `tracking`, `terms.ts` yes. `integrity` and a separate `validation` folder: no | **Backend** |
| `/lib/services/db`, `email`, `polar`, `youtube`, `storage`, `track` | `src/server/<area>/` | `offers`, `startups`, `tracking`, `http`, `policy` yes. `email`, `polar`, `youtube`, `storage`: no | **Backend** |
| `/lib/config.ts` | `src/config/constants.ts` | yes | **Architect** |
| `/db/schema.ts`, `/db/migrations` | schema in `src/db/schema/`; migrations in `drizzle/` | yes | **Backend** (Architect governs schema) |
| `/emails` | `src/emails/` (proposal within R1) | no | Copy: **Growth & Content**. Template code: unassigned |
| `/tests/unit`, `property`, `integration`, `e2e` | colocated `*.test.ts`, `tests/`, `e2e/` | yes | **QA / Security** harness |
| `p.js` (served at `/p.js`) | not placed by R1 | no | **Backend** |
| `/ops` route group | not placed by R1 | no | Unassigned |
| `/drizzle/` | `drizzle/` | yes | founder-reviewed (`CODEOWNERS`) |
| `/src/lib/settlement/`, `/src/lib/money/` in an old `CODEOWNERS` | `/src/server/domain/settlement/`, `/src/lib/money.ts` | `CODEOWNERS` fixed | founder-reviewed |

## 6. Dependency direction and the money path (summary of existing rules)

- The only implementation of settlement is `computeSettlement(terms, metrics, decision)`, a pure function with no I/O, clock, randomness or LLM. The builder simulator, the statement and the backend call the same function (`AGENTS.md` §4.3).
- The `PayoutSimulator` in the UI must call that same function (FES §15.3). How it reaches the client bundle is OQ-21.
- Money is integer cents everywhere. Float arithmetic on money is forbidden outside `lib/money.ts` (`AGENTS.md` §7, §17). The FES lint rule is broader than this; R5 (ADR-006) exempts only `src/server/domain/settlement/` from its arithmetic clause (OQ-20 resolved).
- A component never contains a business rule. A route file never contains business logic (ER-02).

## 7. Superseded observation

The earlier version of this file recorded an unverified observation about a local checkout on branch `feat/d1-scaffold`. That work has since merged to `main` and the observation no longer applies, so it is removed. The `src/lib/utils.ts` versus `src/lib/cn.ts` question it raised is still real and is listed in section 1.1 (OQ-50).
