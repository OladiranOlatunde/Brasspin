# Add @axe-core/playwright as a devDependency

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/axe-playwright-dev-dep · **Base:** main

## What changed and why
Founder ruling 6 (approved) allows `@axe-core/playwright` so Frontend and QA can run axe in Playwright journeys. Pinned exactly to `4.14.0` (no `^` or `~`).

Version choice: `4.14.0` was published 2026-10-15, so it is 54 days old on 2026-12-08. `4.14.1` (2026-11-24) is exactly 14 days old; `4.14.0` is the safer older stable. Its peer dependency `playwright-core >= 1.0.0` is met by the installed 1.65.2. Its dependency `axe-core ~4.14.0` is met by the `axe-core` 4.14.1 already in the lockfile (via eslint-plugin-jsx-a11y), so no new axe-core version is added.

## Files
- package.json (one devDependencies line)
- pnpm-lock.yaml (14 added lines: the importer entry, the package entry, the snapshot entry; no other package added)
- docs/handover/2026-12-08-backend-axe-dev-dep.md

## What I ran and saw
- `npm view @axe-core/playwright time --json` and `versions`: 4.14.0 = 2026-10-15, 4.14.1 = 2026-11-24.
- `pnpm add -D --save-exact @axe-core/playwright@4.14.0`: "Packages: +1". The "Ignored build scripts" warning lists only esbuild (already ignored before this change). No build script approved; `pnpm approve-builds` not run.
- `node -e "require('@axe-core/playwright')"` resolves (exports AxeBuilder, default).
- `pnpm audit --prod`: "No known vulnerabilities found" (note: this covers production deps only, not this devDependency).
- `pnpm lint` clean; `pnpm typecheck` clean; `pnpm test` with DATABASE_URL set: 168 test files passed, 1 skipped; 6045 tests passed, 9 expected fail, 116 todo.
- Not run: `pnpm build` (forbidden for agents), Playwright/axe themselves (no test uses the package yet).

## Open issues and risks
- Package declares engines node >=22.12.0; the repo says >=22 and CI uses node 22 (latest 22.x, which satisfies it). Local node is 22.23.5.
- A 4.14.1 upgrade is available once desired.

## Decisions needed
None.

## Next steps
Merge, then Frontend and QA can `import AxeBuilder from "@axe-core/playwright"` in Playwright specs.
