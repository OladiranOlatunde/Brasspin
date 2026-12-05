# Frontend and ops handover

## A8 — PR #65 hosting options

- Rewrote `docs/ops/hosting-options.md` as a candidate comparison for Render, Railway and Cloudflare Workers plus external PostgreSQL. Recorded Vercel Hobby as rejected because its commercial-use and daily-Cron restrictions do not meet the product needs; Vercel Pro is not recommended.
- Added the five-minute authenticated tick requirements, a 302 p95 <150 ms acceptance test, same-region database guidance, and a staged measurement plan from US and EU locations.
- Attempted to read six official vendor pricing pages on 5 December 2026. The outbound proxy returned HTTP 403 for each request. Current prices and exact plan limits are explicitly marked unverified; no price was guessed.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` each stopped in wrapper install with `ERR_PNPM_IGNORED_BUILDS` for esbuild. Direct ESLint passed; direct TypeScript passed; direct Vitest passed (87 files, 4,069 passed, 16 expected-fail, 55 todo). No build run.
- Needs another lane: Architect owns ADR-033, which still proposes Vercel Pro and contains unverified search-summary prices; update it under the architect lane if this ops research replaces that proposal. Founder still needs to select a platform after current quotes and measured latency exist.
