# Frontend and ops handover

## A9 — PR #69 threat model

- Replaced the five-row draft with a boundary-by-boundary test map for every PRD §10.8 tracking/pixel control and §10.10 auth/roles/tenant-isolation control.
- Each row names the required guard, existing test file when present, and implementation/test gaps. It distinguishes unit/in-memory coverage from real Postgres and deployed-system proof.
- Confirmed main lacks the event-ingest route, `p.js`, pixel key rotation, RLS policies, `*.db.test.ts` isolation tests, deal/deliverable/receipt routes and `/ops`. Existing offer/application/startup authorization tests are mainly in-memory.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Backend to implement missing controls/routes/RLS; QA to add real-Postgres and route-by-route tests; founder/architect to complete provider/operator setup. OQ-60 and OQ-62 are approved; OQ-61 remains open.
