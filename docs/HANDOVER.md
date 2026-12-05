# Frontend and ops handover

## A7 — PR #64 email templates

- E-01 through E-29 have a typed rendering path with a plain-text and escaped HTML version. The shared renderer validates HTTPS action URLs, subject length below 90 characters and the no-exclamation rule.
- E-22 now requires at least one paid offer, renders each offer with its own safe link in HTML and plain text, and requires an unsubscribe URL.
- E-25 requires a nonempty contact reason, states why the recipient was contacted, and requires a direct “Don’t contact me” opt-out URL.
- Checks: focused Vitest passed (1 file, 33 tests). Direct ESLint passed. Direct TypeScript reports 7 existing Backend nullability errors in applications code. Full Vitest: 83 files passed; the pre-existing apply focus test in `src/components/flows/apply/apply-flow.render.test.tsx` failed (`document.activeElement?.id` was empty instead of `apply-heading`); 4,064 passed, 16 expected-fail, 55 todo. `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. No build run.
- Needs another lane: mail sender/outbox and delivery idempotency; backend unsubscribe/one-click opt-out endpoint and stored consent; callers must supply the reason for E-25 and an offer list for E-22.
