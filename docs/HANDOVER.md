# Frontend and ops handover

## A4 — PR #79 deliverables

- Added the founder review screen at `/founder/deals/[dealId]/deliverables/[n]/review` for creator-reported view counts. It shows the creator-reported label, count, screenshot count, a three-day decision deadline, and accept/exclude controls. If the review window expires, the UI presents the PRD automatic exclusion outcome and disables a decision.
- Added `submittedOn` to the typed evidence sample so the deadline has an explicit start date. This remains sample-only until the API provides submission timestamps and records decisions.
- Confirmed the creator draft and post forms are routable at `/creator/deals/[dealId]/deliverables/[n]`; the existing deliverables render tests cover both forms.
- Checks: focused Vitest 3 files, 49 passed; full Vitest 88 files, 4327 passed, 16 expected-fail, 55 todo; direct ESLint passed; direct TypeScript reported 7 existing Backend nullability errors in applications code. `pnpm lint`, `pnpm typecheck`, and `pnpm test` each stopped during the wrapper's install step with `ERR_PNPM_IGNORED_BUILDS` for esbuild. No build run.
- Needs another lane: Backend review endpoint and persistent decisions; server-side enforcement of the three-day deadline; read model for evidence submission time and screenshot evidence; statement computation must apply accepted creator-reported numbers and show the excluded `would add` amount.
