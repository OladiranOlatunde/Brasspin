# Dependency audit and licence inventory

**Observed:** 5 December 2026 against the merged `origin/main` checkout.

**Tool version:** runtime `pnpm 11.25.0`; `package.json` declares `pnpm@10.34.9`. Results below are the actual output from this environment and should be repeated with the pinned version before release.

## Vulnerability audit

Command:

```sh
pnpm audit --prod
```

Observed output:

```text
No known vulnerabilities found
```

This confirms QA's report for production dependencies at the time of the run. The default audit, which also includes development dependencies, returned a different result:

```text
esbuild: moderate
Vulnerable versions: <=0.24.2
Patched versions: >=0.25.0
Path: drizzle-kit@0.31.11 > @esbuild-kit/esm-loader@2.6.5 > @esbuild-kit/core-utils@3.3.2 > esbuild@0.18.20
Advisory: GHSA-67mh-4wv8-2f99
1 vulnerabilities found
Severity: 1 moderate
```

`pnpm why esbuild` reported three installed versions: `0.18.20` under the `@esbuild-kit` chain above, `0.25.12` through `drizzle-kit`, and `0.28.2` through `tsx`/Vite. The vulnerable `0.18.20` instance is development-only but is still installed and is within the advisory's affected range. Do not expose a development server publicly. Backend owns the `drizzle-kit` dependency/lockfile update and must verify the full audit after upgrading; no dependency changes are made in this PR.

## Licence inventory

Commands:

```sh
pnpm licenses list --json
pnpm licenses list --prod --json
```

The full inventory contained **484 package/version rows across 483 package names and 14 reported licence identifiers**. The production-only inventory contained **121 package/version rows and 9 identifiers**.

| Licence | All dependencies | Production dependencies |
|---|---:|---:|
| MIT | 416 | 100 |
| ISC | 14 | 6 |
| Apache-2.0 | 27 | 9 |
| LGPL-3.0-or-later | 1 | 1 |
| BlueOak-1.0.0 | 4 | 0 |
| Python-2.0 | 1 | 0 |
| MPL-2.0 | 3 | 0 |
| CC-BY-4.0 | 1 | 1 |
| BSD-2-Clause | 9 | 0 |
| BSD-3-Clause | 4 | 1 |
| Unlicense | 1 | 1 |
| CC0-1.0 | 1 | 0 |
| MIT-0 | 1 | 1 |
| 0BSD | 1 | 1 |

Production entries for additional review:

- `@img/sharp-libvips-linux-x64@1.3.5` — LGPL-3.0-or-later.
- `caniuse-lite@1.0.30001829` — CC-BY-4.0.
- `fast-sha256@1.3.0` — Unlicense.

Development-only entries outside MIT/ISC/Apache/BSD include `axe-core`, `lightningcss` and `lightningcss-linux-x64-gnu` (MPL-2.0); `argparse` (Python-2.0); and four packages reporting BlueOak-1.0.0. Review applicable notices/attribution and distribution obligations before release. This output is an inventory, not a legal clearance. The full command output was grouped by license and included package names, versions and package metadata; rerun it to get the complete current list.

## Limits and next actions

- The package manager used for this observation is newer than the version declared by the repo. Repeat both audits and inventories with pnpm 10.34.9 in CI or a pinned environment.
- `pnpm audit --prod` returned no vulnerabilities; `pnpm audit` found one moderate development-only advisory. Report both results; do not summarize the whole project as vulnerability-free.
- Backend owns the esbuild/drizzle-kit update because package and lockfile changes are outside Ops ownership. Re-run `pnpm audit --prod`, `pnpm audit`, `pnpm licenses list --json` and `pnpm licenses list --prod --json` after that update.

## Re-run on the pinned pnpm (6 December 2026)

The 5 December run used a different pnpm than `package.json` pins. Repeated on `pnpm 10.34.9` against `gpt/dependency-audit` after merging `main` (lockfile unchanged: `pnpm install --frozen-lockfile` succeeded).

`pnpm audit --prod` printed: `No known vulnerabilities found`.

`pnpm audit` (all dependencies) printed one finding, unchanged from 5 December: moderate, `esbuild` `<=0.24.2`, patched `>=0.25.0`, path `.>drizzle-kit>@esbuild-kit/esm-loader>@esbuild-kit/core-utils>esbuild` (advisory GHSA-67mh-4wv8-2f99), "1 vulnerabilities found, Severity: 1 moderate".

Reading: the finding is in a development-only chain (the migration tool) and affects a development server, which this project does not run in production. It is not in the production dependency set. Fixing it means updating `drizzle-kit` or overriding the nested `esbuild`, which is a dependency change for Backend and needs your approval (`CLAUDE.md` §4). Nothing was changed here.
