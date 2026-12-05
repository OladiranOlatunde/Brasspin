# Frontend and ops handover

## A6 — PR #63 environment example

- Audited environment reads on `origin/main` and open Backend PR refs #81, #82, #83, #85, #88, #90, #91 and #92. The added Backend variables are `RETURN_TO_SECRET` and `RATE_LIMIT_SECRET`; both are present in `.env.example`. `DATABASE_MIGRATION_URL` and `DATABASE_URL` are read by Drizzle/runtime configuration and are present.
- Added the operator step for provisioning `bp_app` as a login in each environment after applying the role-grant migration. The password placeholder is explicitly set out of band; no real value is included. The file directs operators to keep local, preview, staging and production settings and secrets separate.
- `.env.example` also labels the Auth.js, tracking, CI, seed and k6 variables as required or optional for their use case. The seed and k6 variables are placeholders for their respective ops tasks and are not read by current application code on main.
- Checks: `pnpm lint`, `pnpm typecheck`, and `pnpm test` each stopped in wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript reported 7 existing Backend nullability errors in applications code; direct Vitest passed (83 files, 4,032 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: none for this `.env.example` change. Backend owns the role-grant migration and actual database provisioning.
