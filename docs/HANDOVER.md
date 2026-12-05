# Handover

## 2026-12-05 — PR #75 apply form completion (US-04, R21–R23)

### What changed and why

Completed the remaining US-04 apply fields in the frontend: explicit angle choice (including “My own”), platform handle, free-text multi-select formats, up to three country codes, and the existing product-use, product-note, brand-deal, and one-sentence description inputs. The typed payload follows the posted Backend contract in PR #88. The angle and platform selections are checked against the offer data in the mock flow. The terms copy still follows R22 and the work-links label still follows R23.

The focus assertion in `apply-flow.render.test.tsx` already used `waitFor` on this branch. After the form changes, the file passed 20 consecutive runs, 13 tests per run.

### Files

- `src/components/copy/apply.ts`
- `src/components/flows/apply/apply-draft.ts`
- `src/components/flows/apply/apply-flow.tsx`
- `src/components/flows/apply/apply-form.tsx`
- `src/components/flows/apply/apply-limits.ts`
- `src/components/flows/apply/apply-payload.ts` and tests
- `src/components/flows/apply/apply-validation.ts` and tests
- `src/components/flows/apply/mock-applications.test.ts`
- `src/components/offers/mock-offers.ts`
- `src/components/offers/offer-types.ts`

### Checks run and observed

- `pnpm lint`, `pnpm typecheck`, and `pnpm test` could not reach their scripts through the environment's pnpm wrapper. With `XDG_DATA_HOME=/tmp/brasspin-pnpm-data`, the wrapper stopped during dependency preparation with `ERR_PNPM_IGNORED_BUILDS` for `esbuild@0.18.20`, `esbuild@0.25.12`, and `esbuild@0.28.2`. An initial `pnpm test` attempt also reported `ENOENT` creating `/home/agent/.local/share/pnpm`. Generated lockfile and workspace-file changes from the wrapper were removed; no dependency files are part of this task.
- `node_modules/.bin/eslint .`: exited 0, no output.
- `node_modules/.bin/tsc --noEmit`: failed with seven nullability errors in `src/server/applications/fake-repository.test-utils.ts` and `src/server/applications/service.ts` (`offer.slotsTotal`, `offer.platforms`, and `offer.deliverableType`). These files are Backend-owned; PR #82 addresses nullable offer handling.
- `node_modules/.bin/vitest run`: 84 files passed; 4,101 passed, 16 expected failures, 55 todo.
- `node_modules/.bin/vitest run src/components/flows/apply/apply-flow.render.test.tsx`, repeated 20 consecutive times: each run passed 1 file and 13 tests.
- `git diff --check`: clean.

### Open issues, risks, and decisions

- Backend PR #88 is stacked and not merged. Payload keys and field limits were matched to its PR description; an API integration check remains pending until that contract lands.
- PRD F-41 includes newsletter as a channel, while PR #88’s strict platform enum lists only YouTube, TikTok, Instagram, and X. The frontend follows the posted API enum for this request. Backend must reconcile newsletter support with the application contract; this feature remains a gap until then.
- `docs/STATUS.md`, requested at kickoff, is absent from `origin/main`; no implementation status document was available to update.
- `pnpm` script-level verification remains blocked by dependency build-script approval in this runtime. Direct local binaries were run as listed above.

### Exact next steps

1. Push the new commit to the existing `frontend/apply-fix` branch and update PR #75 with this report.
2. Backend resolves the PRD F-41 newsletter/platform contract mismatch and lands PR #88; re-check the application API contract before wiring the UI.
3. Backend merges or retargets the nullable-offer fix from PR #82 so `pnpm typecheck` can be re-run on a green base.

## 2026-12-05 — PR #76 wrapper route (US-07, R20)

### What changed and why

Added the public wrapper page at `/try/[code]/link`. It calls a server-only typed mock matching Backend PR #90's posted `loadWrapper` result shape, redirects direct-mode codes through `/try/[code]`, sets `noindex` and a canonical URL to `/try/[code]`, and renders the existing wrapper states without putting the campaign destination URL in the page data or HTML. The preview route remains development-only and noindex.

The EC-36 unavailable state is rendered by the existing `WrapperView`. The mock includes a frontend-only reachability status because PR #90 does not return one; the ADR-028 decision to leave T19 off remains in force.

### Files

- `src/app/try/[code]/link/page.tsx` and `page.render.test.tsx`
- `src/app/preview/wrapper/[state]/page.tsx`
- `src/components/wrapper/load-wrapper.ts`
- `src/components/wrapper/wrapper-load-view.ts`
- `src/components/wrapper/wrapper-metadata.ts`

### Checks run and observed

- `pnpm lint`, `pnpm typecheck`, and `pnpm test` were invoked; the Cloud `pnpm` wrapper stopped during dependency preparation with `ERR_PNPM_IGNORED_BUILDS` for esbuild. It did not reach those project scripts. Generated lockfile/workspace changes were removed.
- `node_modules/.bin/eslint .`: exited 0, no output.
- `node_modules/.bin/tsc --noEmit`: seven Backend nullability errors remain in `src/server/applications/fake-repository.test-utils.ts` and `src/server/applications/service.ts`; no wrapper-page errors.
- `node_modules/.bin/vitest run`: 87 test files passed; 4,160 passed, 16 expected failures, 55 todo.
- Focused wrapper and route tests: 4 files passed, 61 tests passed.
- `git diff --check`: clean.
- Not run: build, axe, Lighthouse, real browser or phone. The link-page LCP/JS budgets are not measured.

### Open issues, risks, and decisions

- Backend PR #90 is stacked and unmerged. Replace the typed mock with `loadWrapper` from `src/server/tracking/runtime.ts` after it lands, and reconcile any contract differences.
- PR #90 does not expose the EC-36 reachability state; ADR-028 keeps T19 off. The UI state is covered by mock data, but the production page cannot receive this state from the current Backend contract. Do not add a reachability fetch or alert without an approved SSRF design and ruling.
- The report form still has no Backend endpoint, and wrapper telemetry (`video_play`, `coupon_copied`) is not connected.
- `docs/HANDOVER.md` is also being added by PR #75 from its own main-based branch. Reconcile the entries by merging current `origin/main` into this PR after #75 merges; do not stack this PR on #75.
- `docs/STATUS.md` remains absent from `origin/main`.

### Exact next steps

1. Push this route update to `frontend/wrapper-page` and update PR #76 with the implementation report.
2. After PR #90 merges, replace the typed mock with Backend's loader and confirm the final return type and EC-36 signal.
3. After PR #75 merges, merge `origin/main` into this branch and reconcile both handover entries.
4. QA runs axe, a Lighthouse measurement and an end-to-end route check; report results against the 2.0 s LCP and 15 KB JS targets.

Merge update: both handover entries reconciled after #75 merged; current main merged into #76. Fresh CI verification pending.

## A4 — PR #79 deliverables

- Added the founder review screen at `/founder/deals/[dealId]/deliverables/[n]/review` for creator-reported view counts. It shows the creator-reported label, count, screenshot count, a three-day decision deadline, and accept/exclude controls. If the review window expires, the UI presents the PRD automatic exclusion outcome and disables a decision.
- Added `submittedOn` to the typed evidence sample so the deadline has an explicit start date. This remains sample-only until the API provides submission timestamps and records decisions.
- Confirmed the creator draft and post forms are routable at `/creator/deals/[dealId]/deliverables/[n]`; the existing deliverables render tests cover both forms.
- Checks: focused Vitest 3 files, 49 passed; full Vitest 88 files, 4327 passed, 16 expected-fail, 55 todo; direct ESLint passed; direct TypeScript reported 7 existing Backend nullability errors in applications code. `pnpm lint`, `pnpm typecheck`, and `pnpm test` each stopped during the wrapper's install step with `ERR_PNPM_IGNORED_BUILDS` for esbuild. No build run.
- Needs another lane: Backend review endpoint and persistent decisions; server-side enforcement of the three-day deadline; read model for evidence submission time and screenshot evidence; statement computation must apply accepted creator-reported numbers and show the excluded `would add` amount.

## 5 Dec 2026: B7 security remainder (Claude Code, Backend Engineer)

- **Permissions-Policy** added in `next.config.ts` (camera, microphone, geolocation, payment, usb, motion sensors, interest-cohort all off). The existing headers and the report-only CSP are unchanged.
- **Public-page limit** (120/min/IP) in `src/middleware.ts`, logic in `src/server/rate-limit/public-pages.ts`. Routes: `/`, `/offers`, `/offers/{slug}`. Counts GET and HEAD only. Fails open. See ADR-035 (proposed).
- **No `force-dynamic` or `no-store` outside the API and `/try`.** `grep -rn "force-dynamic\|no-store" src/app` finds only `src/app/api/**` and `src/app/try/[code]/**`; the middleware adds no headers when it allows a request.
- **`x-forwarded-for` trust** recorded in `public-pages.ts` and ADR-035: assumes Vercel (or a proxy that overwrites it).
- The limiter core was split into `limiter-core.ts` (no crypto import, key derivation injected) and `limiter.ts` (same exports as before, Node key). Existing callers are unchanged.

**Needs another lane.** QA: `tests/security/auth-and-offers-review.test.ts` has `it.fails("F-03 sets Permissions-Policy")`, which now fails because the header exists. Flip it to a plain `it`. Ops: `RATE_LIMIT_SECRET` and `DATABASE_URL` must be set for the middleware to count anything (it does nothing without them). `.env.example` lists `RATE_LIMIT_SECRET` (not mine to edit).
