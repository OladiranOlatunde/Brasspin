# Frontend and ops handover

## A9 — PR #66 k6 check

- Inspected `ops/k6/try-redirect.js`; it checks redirect status, absence of `Set-Cookie`, failed request rate and the 150 ms p95 threshold.
- Could not run k6 locally: `k6`, `psql` and `pg_isready` are unavailable, and `docker ps` showed no running containers. The `/try` route on main uses PostgreSQL and tracking configuration, so a local server without those inputs returns 503 rather than measuring the redirect. No latency numbers were produced.
- Added `ops/k6/README.md` with the observed blockers and the staging procedure. The staging origin, database and tracking fixture still need to be provided.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed after naming the k6 default function; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Backend/QA to provide a staging route and fixture; ops/CI to install k6 and wire scheduled or manual reporting.
