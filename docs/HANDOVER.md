# Handover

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
