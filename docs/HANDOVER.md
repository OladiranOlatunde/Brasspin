# Frontend and ops handover

## A9 — PR #68 dependency audit and licences

- `pnpm audit --prod` output: `No known vulnerabilities found` (confirms QA's production-only report).
- Full `pnpm audit` reports 1 moderate development dependency advisory: GHSA-67mh-4wv8-2f99 affects `esbuild <=0.24.2`; the path is `drizzle-kit@0.31.11 > @esbuild-kit/esm-loader@2.6.5 > @esbuild-kit/core-utils@3.3.2 > esbuild@0.18.20`. `pnpm why esbuild` found 0.25.12 and 0.28.2 as well; the 0.18.20 instance is the affected one. Backend owns the update.
- `pnpm licenses list --json`: 484 package/version rows, 483 unique names, 14 license identifiers. `--prod`: 121 rows and 9 identifiers. Production review items: LGPL-3.0-or-later (`@img/sharp-libvips-linux-x64`), CC-BY-4.0 (`caniuse-lite`), Unlicense (`fast-sha256`). Full counts are in `docs/ops/dependency-audit.md`.
- The runtime pnpm is 11.25.0 while the repo declares 10.34.9; repeat in a pinned CI environment before release.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped during wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint, direct TypeScript and direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Backend to update the affected dev dependency and regenerate the lockfile; legal/operations to review production LGPL, CC-BY and Unlicense notices/obligations.
