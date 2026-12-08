# axe and keyboard runs over every sample page, at 390 and 1280 px

**Lane:** frontend · **Date:** 2026-12-08 · **Branch:** frontend/axe-keyboard-specs · **Base:** main

## What changed and why
Task 5 of the wave 2 Frontend brief, now that `@axe-core/playwright` 4.14.0 is on main (#164, ruling 6). Two new Playwright specs run over every page in `e2e/helpers/sample-pages.ts` (74 pages) in both projects (`mobile-390`, `desktop-1280`):

- `e2e/axe.spec.ts`: `AxeBuilder` with tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa (includes colour contrast). Fails with rule ids and selectors.
- `e2e/keyboard.spec.ts`: Tab through the page; every visible control is reached (a radio group counts as one stop), every focused control shows an outline or ring, and focus leaves the page after the last control (no trap).

One real defect found and fixed: the offer builder's progress bar had no accessible name (`aria-progressbar-name`, serious). `progress-rail.tsx` now names it from the visible "N of 8 ready" text with `aria-labelledby`; test added in `offer-builder.render.test.tsx`.

## What I ran and saw
Run against `next dev -p 3011` on this branch (not a production build), with the pre-installed Chromium at `/opt/pw-browsers/chromium` because the browser Playwright 1.65.2 pins (build 1255) is not installed here. A scratch config added the executable path; it is not committed.
- Before the fix: axe 146 passed, 2 failed (offer builder, both widths: `aria-progressbar-name`).
- After the fix: `playwright test e2e/axe.spec.ts e2e/keyboard.spec.ts`: 291 passed, 5 failed. The 5 were my keyboard spec's own counting (radio groups, a date field's four stops, dev overlay), not product defects; I corrected the spec.
- Final: `e2e/axe.spec.ts` after the fix and `e2e/keyboard.spec.ts` after the spec correction: axe 148 passed (74 pages x 2 widths) in the second run, keyboard 148 passed (74 x 2) in the third. The two specs were not run together in one command after the last edit.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: see the PR.
- Widths: 390 and 1280 only. Nothing is claimed for other widths.

## Not covered / NOT RUN
- Pages that are not on main yet are not in the list: the receipt, payment handshake, results and ingest screens (#160, #161, #162) and the sign-in-sent state (#184). Each adds its states to `sample-pages.ts`, so both specs pick them up once merged; they need a run then.
- axe finds about a third of accessibility problems; this is not a manual screen-reader check.
- Lighthouse: NOT RUN (no staging).
- CI has no e2e job, so these specs do not run automatically yet.
- Order of focus is asserted per screen in `src/components/a11y-keyboard.test.tsx` (jsdom), not here.

## Open issues and risks
- The keyboard spec ignores `nextjs-portal` (dev overlay) and treats native date fields as having their own ring.

## Decisions needed
- QA/Backend: whether to add an e2e job to CI so these run on every PR.
