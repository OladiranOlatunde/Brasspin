# Frontend and ops handover

## A9 — PR #70 development seed

- Compared every seed INSERT column against `src/db/schema/identity.ts` and `src/db/schema/offers.ts`; all listed columns exist. Checked the draft default, required enum values, foreign keys and demo constraints.
- Seed remains **UNVERIFIED**: the local environment has no PostgreSQL container/client. PR #70's GitHub `db` job passed, but `.github/workflows/ci.yml` runs `pnpm test` only and does not execute `scripts/seed.ts`.
- Added `docs/ops/seed-validation.md` with the column map, safe run criteria and exact verification still required (row counts, foreign keys, draft status, idempotent second run).
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint and TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: CI/Backend to add the seed execution to the PostgreSQL 16 service job; #63 separately adds `SEED_CONFIRM_DATABASE_URL` to `.env.example` and is still open.
