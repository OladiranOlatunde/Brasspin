# Wave 2 tasks (7 December 2026)

Authority: `docs/architecture/founder-rulings-2026-12-07-b9.md`. Read `AGENTS.md`, `CLAUDE.md`, your role prompt, `docs/STATUS.md`, `docs/architecture/go-no-go-2026-12-14.md` and the newest files in `docs/handover/` first.

## Rules for everyone

1. **Everything is built. Nothing is cut or deferred** (founder, 4 and 7 Dec). Work in parallel: **Backend and Frontend run subagents**, one per independent slice, each in its own worktree and branch from `main`.
2. Every PR is based on `main`, is small, and has one handover file `docs/handover/YYYY-MM-DD-<role>-<slug>.md` (ADR-040). Never stack. If you depend on an unmerged PR, say so and build the part that does not depend on it.
3. **VERIFY BEFORE YOU DECLARE DONE.** For each task report: the exact command and what you saw (counts), the acceptance bullet each test maps to, the AGENTS.md §14 level you reached, or "NOT RUN: reason". No evidence means NOT DONE. Run `pnpm lint`, `pnpm typecheck`, `pnpm test` before every push; Backend and QA also run the DB suite against local Postgres. Never run `pnpm build` locally. Report a CI job only if you saw it finish.
4. **Secrets in tests:** build fake secrets at run time from short parts or use low-entropy values such as `"s".repeat(40)`. Never commit a key-shaped literal. Never edit `.gitleaksignore` without the founder's explicit approval for that exact fingerprint.
5. **Do not force-push or rewrite history.** If a bad commit is in a PR range, open a fresh branch from `main` with the same tree in one commit, open a new PR, and close the old one.
6. Money is integer cents through `money.ts`. No escrow, wallet or payout wording. Brand name only through `BRAND.name`. Tokens only: no hex, inline styles or arbitrary Tailwind. Do not edit the PRD, FES-001 or AGENTS.md.
7. Do not merge or approve PRs. Open PRs as draft until CI is green, then mark ready. Fix red CI before starting the next task.
8. When blocked, build everything that is not blocked and say exactly what you are waiting for.

## Migrations (two Backend engineers work at once)

Schema goes first in a **tiny migration-only PR** (migration, schema file, `docs/architecture/review-*.md` note) that merges before service code depends on it. Backend 1 takes the next numbers first; before pushing a migration, merge `main` and renumber if a lower number has landed. Never edit a migration that is on `main`. `drizzle/meta/_journal.json` conflicts are resolved by re-running the generator, not by hand.

## Lanes and ownership

| Lane | Owns |
|---|---|
| Backend 1 | The money chain: deal state exits, statement run, mark-paid, dispute, acknowledge, receipts, reminders and overdue |
| Backend 2 | RLS, ingest and pixel, conversion-based pay wiring, Polar and passes, email outbox sender, dependencies (`package.json`), env |
| Frontend | Invite page, statement, mark-paid, dispute, receipt screens, pricing, a11y, components doc |
| QA | Pins, cross-tenant, E2E, k6, copy gates, independent re-runs |
| Content | Legal pages (Basecamp adaptation), pricing, FAQ, email, outreach copy |
| Ops | Staging, backups, tick, Polar sandbox, Lighthouse |
| Architect | STATUS, go/no-go, ADRs, reviews, change control |
