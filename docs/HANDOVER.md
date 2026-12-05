# Frontend and ops handover

## A9 — PR #67 ops runbooks

- Added explicit owner/action/verification steps to support and dispute handling, including specific cases for payment, settlement, evidence, receipts, refunds and fraud.
- Added exact repo/CI/k6 commands and evidence checks to the launch checklist. Marked the health endpoint, tick/scheduler and operator actions as blocked because the routes/services are absent on `origin/main`; instructs operators not to substitute SQL mutations.
- Confirmed `src/app/api` on main has offer/application/startup routes only; there is no `/ops`, health, webhook, tick, receipt or report route. `/docs/runbooks` already describes seven missing PRD §10.16 incident runbooks as not implemented; these require Backend/Architect/Content work when the underlying services and host are selected.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No production actions or database writes performed; no build run.
- Needs another lane: Backend/Architect to implement and expose the ops actions, tick, webhooks, outbox, health/monitoring and audit verification paths; Founder to select the support inbox and host; Architect/Content to complete the seven provider-specific PRD §10.16 runbooks after hosting is selected.
