# Brasspin lanes

Five agents work in parallel. Each owns a set of paths. The OpenCode config blocks edits outside them, so agents cannot collide.

## Authority

1. `docs/Brasspin_PRD.md` governs behaviour, money, states and scope.
2. `docs/FES-001.md` governs visuals and UI copy.
3. `AGENTS.md` and `docs/agents/ROLE_PROMPTS.md` govern how agents work.

No agent edits these. A conflict goes in the PR description; the founder decides.

## Ownership

| Lane | Edits | Never touches |
|---|---|---|
| architect | `docs/architecture/**`, `docs/adr/**`, `docs/STATUS.md` | any code |
| backend | `src/server`, `src/db`, `src/lib`, `src/auth`, `src/app/api`, `drizzle/`, `package.json`, `pnpm-lock.yaml`, `src/config/**` (constants, env, feature flags, brand is read-only: see note) | UI, tests |
| frontend | `src/app` (except `api`), `src/components`, `src/styles`, `public` | server code, API routes, `package.json` |
| qa | `tests/**`, `e2e/**`, `playwright.config.ts`, `vitest.config.ts` | app code |
| content | `docs/launch`, `docs/runbooks`, `docs/help` | code, specs |

Config note (founder ruling 6 Dec 2026, ADR-036 OQ-77): backend owns everything under `src/config/**`, including `feature-flags.ts`. Frontend imports from it and never edits it. `src/config/brand.ts` stays read-only for every lane (the product name is changed only by the founder).

Shared files: only backend edits `package.json` and `pnpm-lock.yaml`. If another lane needs a dependency, it writes "Needs another lane: add `<package>`" in its PR.

## Rules for every agent

- One branch per task: `<lane>/<short-task>`, from an up-to-date `main`.
- Run `pnpm lint`, `pnpm typecheck`, `pnpm test`. Never `pnpm build`; CI builds.
- One shell command at a time.
- Open a PR to `main` and stop. Never merge, approve or push to `main`.
- Small PRs: reviewable in ten minutes.
- Money is integer cents. No escrow, wallets or payouts (K3). The product name comes only from `src/config/brand.ts`.

## Founder merge routine

Merge PRs one at a time, in the order they arrive. After each merge, tell the next agent to `git pull` and `git rebase main` before its PR.

## Running sessions

Run at most 3 sessions at once. Use a separate `git worktree` per session so branches never share a working folder. The laptop only runs lint, typecheck and test.

## Work queue (first 48 hours)

**architect**
1. `docs/architecture/overview.md`: modules, data flow, `/try/[code]` redirect path with the 150 ms target.
2. `docs/adr/`: ADRs for the stack (O-1), hosting (O-19), settlement determinism and signed receipts.

**backend**
1. Finish the scaffold dependencies and lockfile.
2. Drizzle schema from the PRD data model, with integer-cent money columns and the `bp_` prefix.
3. Sign-in (Auth.js v5).
4. Offer create/read API for US-01.

**frontend** (no backend needed)
1. Design tokens and Tailwind theme from FES-001.
2. Core components: buttons, status badges (icon plus label), form fields.
3. App shell, then the US-01 offer builder UI against mocked data.

**qa**
1. Invariant tests: integer cents, brand-name rule, no money-holding terms.
2. Settlement determinism test skeletons from the PRD.
3. e2e skeleton for the offer builder.

**content**
1. Launch copy for the invited founders: passes, invite-first deals (replaces "first 30 founders, first listing free", 7 Dec 2026).
2. Outreach drafts and a founder FAQ.
3. Runbook for support and disputes.

## Kickoff prompts

Paste one into each session after selecting that lane's agent.

**architect**
> Read AGENTS.md, ROLE_PROMPTS sections 0 and 1, and docs/LANES.md. Do the architect work queue items 1 and 2. One PR per item. Stop after opening each PR.

**backend**
> Read AGENTS.md, ROLE_PROMPTS sections 0 and 2, and docs/LANES.md. Do the backend work queue in order. One PR per item. Stop after opening each PR.

**frontend**
> Read AGENTS.md, ROLE_PROMPTS sections 0 and 3, FES-001, and docs/LANES.md. Do the frontend work queue in order. One PR per item. Stop after opening each PR.

**qa**
> Read AGENTS.md, ROLE_PROMPTS sections 0 and 5, and docs/LANES.md. Do the qa work queue in order. One PR per item. Stop after opening each PR.

**content**
> Read AGENTS.md, ROLE_PROMPTS sections 0, 6 and 7, and docs/LANES.md. Do the content work queue in order. One PR per item. Stop after opening each PR.
