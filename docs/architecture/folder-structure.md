# Folder structure and ownership

**Status:** Baseline for review. The tree below is reproduced from FES-001 v1.1 §5. No folder has been created or verified by this PR. It is docs-only.
**Sources:** FES-001 §5, §5.1, §5.2.1; `docs/agents/ROLE_PROMPTS.md` ownership table and role prompts; `AGENTS.md` §3; `.github/CODEOWNERS`.

**Important.** The PRD (§10.2), `AGENTS.md` §3 and the role prompts describe a different layout from FES-001 §5: root-level `/app`, `/lib/domain`, `/lib/services`, `/db`, `/emails`, `/tests`. That layout is **not** inside the FES `src/` tree. This file does not choose between them. Section 5 lists every path that is required by one document and has no place in the FES tree. The conflicts are OQ-01 to OQ-04 in `open-questions.md`.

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

## 2. Module rules (FES-001 §5.1, §5.2.2)

| ID | Rule |
|---|---|
| ER-02 | `app/` files contain routing, data loading and composition only. No business logic. No styling beyond layout classes |
| ER-03 | Dependencies point down: `app -> flows -> kit -> ui -> lib`. `ui` never imports from `kit`, `flows` or `server`. `kit` never imports from `flows`. Enforced by ESLint `import/no-restricted-paths` |
| ER-04 | `server/` carries `import "server-only"`. Client components never import it |
| ER-05 | One component per file. Filename is the component name in kebab-case. Named export. No default exports except Next route files |
| ER-06 | Props use a named `type`. No `any`. No non-null `!` without a comment |
| ER-07 | Every `flows/*` module exposes a Zod schema, a step config array, a client `Flow` component and a server action. Nothing else leaks out |
| ER-08 | Money, dates and URLs are formatted only through `lib/money.ts`, `lib/dates.ts`, `lib/urls.ts` |
| ER-09 | PRD constants (C-xx) come from `config/constants.ts`. The UI never hard-codes `39`, `30`, `0.15` and so on |
| ER-10 | Feature flags are read through `config/feature-flags.ts`. The UI hides features whose flag is off; it does not disable them with a tooltip |
| ER-11, ER-12 | Server Component by default. `"use client"` only on the smallest interactive leaf. A page is never a client component |
| ER-13 | Data is fetched in server components. No `useEffect` data fetching |
| ER-14 | Mutations are server actions validated by the same Zod schema as the client form, returning `Result<T>` |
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

## 4. Review responsibilities across all folders

| Role | Reviews |
|---|---|
| Architect | Module boundaries, no duplicate logic, no second settlement implementation, migrations append-only, config not literals, flags have on/off tests |
| QA / Security | Every PR: findings ranked with evidence, verdict APPROVE or BLOCK. Owns tests, cross-tenant suite, a11y and performance gates |
| Designer | Every UI PR: written sign-off or a numbered defect list |
| Technical Documentation | After each merged PR: STATUS and registry updated; report matches diff |

## 5. Paths required elsewhere that have no place in the FES tree

None of these are placed. Placement is an open decision (OQ-01 to OQ-04).

| Path | Required by | Contents | Owner stated by role prompts |
|---|---|---|---|
| `/lib/domain/settlement`, `states`, `integrity`, `validation` | PRD §10.2, `AGENTS.md` §3 and §4 | Pure business rules. No I/O | **Backend** |
| `/lib/services/db`, `email`, `polar`, `youtube`, `storage`, `track` | PRD §10.2, `AGENTS.md` §3 | I/O adapters | **Backend** |
| `/lib/config.ts` | PRD §10.2, §10.3, `AGENTS.md` §3 | Every C-xx constant | **Architect** |
| `/db/schema.ts`, `/db/migrations` | PRD §10.2, §10.4.4 | Drizzle schema, append-only migrations | **Backend** (Architect governs schema) |
| `/emails` | PRD §10.2 | React Email templates E-01 to E-22 (E-23 added in v1.1) | Copy: **Growth & Content**. Template code: unassigned |
| `/tests/unit`, `property`, `integration`, `e2e` | PRD §10.2, §10.15 | Test pyramid | **QA / Security** harness. Builders add their own unit tests |
| `p.js` (served at `/p.js`) | PRD §10.8.2 | Pixel script under 3 KB gzipped | **Backend** |
| `/ops` route group | PRD §10.10 | Operator console | Unassigned |
| `/drizzle/` | `.github/CODEOWNERS` | Founder-reviewed migrations path | |
| `/src/lib/settlement/`, `/src/lib/money/` | `.github/CODEOWNERS` | Founder-reviewed money paths | |

## 6. Dependency direction and the money path (summary of existing rules)

- The only implementation of settlement is `computeSettlement(terms, metrics, decision)`, a pure function with no I/O, clock, randomness or LLM. The builder simulator, the statement and the backend call the same function (`AGENTS.md` §4.3).
- The `PayoutSimulator` in the UI must call that same function (FES §15.3). How it reaches the client bundle is OQ-21.
- Money is integer cents everywhere. Float arithmetic on money is forbidden outside `lib/money.ts` (`AGENTS.md` §7, §17). The FES lint rule is broader than this (OQ-20).
- A component never contains a business rule. A route file never contains business logic (ER-02).

## 7. Observation about the working tree (read-only, unverified)

While locating the repository, the main checkout at `C:\Users\HomePC\Documents\Brasspin` was on branch `feat/d1-scaffold` with uncommitted, untracked scaffold files, including `src/app/`, `src/config/brand.ts` and `src/lib/utils.ts`. That work belongs to another agent. It is not on `main`, was not changed by this PR, and has not been reviewed. It uses the `src/` root. It uses `src/lib/utils.ts`, while FES §4.1 names `src/lib/cn.ts` for the `cn()` helper (OQ-04). Treat it as *existing implementation, unverified*.
