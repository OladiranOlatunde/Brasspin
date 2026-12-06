# Environment variable coverage

**Checked:** 6 December 2026. Method: search the source for `process.env.X`, `source.X`, `readFlag("X")` and zod keys, then compare with `.env.example`. A search can miss a variable read in an unusual way, so treat "complete" as "no gap found by this search".

## `main` (`60fb648`): no gap found

Variables used: `APP_ORIGIN`, `AUTH_EMAIL_FROM`, `AUTH_ENABLED`, `AUTH_RESEND_KEY`, `AUTH_SECRET`, `DATABASE_MIGRATION_URL`, `DATABASE_URL`, `RATE_LIMIT_SECRET`, `RETURN_TO_SECRET`, `TRACKING_SALT_SECRET`, plus `CI` and `NODE_ENV`. All appear in `.env.example`. `.env.example` also lists `BASE_URL`, `TRY_CODE` (k6) and `SEED_CONFIRM_DATABASE_URL` (seed), which no `src` code reads: they belong to scripts.

## The Backend stack (`backend/flags-guard`, #126): nine variables missing

These are read by code in the stack and are **not** in `.env.example` on that branch. Add them in the PR that introduces each (Backend owns `.env.example` changes with the code; I did not edit the stack).

| Variable | Read by | Rule in code | Add to `.env.example` as |
|---|---|---|---|
| `BOARD_ENABLED` | `src/config/feature-flags.ts` | Only the exact text `true` turns it on. Default off | `# Optional: true shows the public offer board. Default off (ADR-036).` |
| `APPLICATIONS_ENABLED` | same | Same | `# Optional: true enables the application queue. Default off (ADR-036).` |
| `CRON_SECRET` | `src/config/env.ts` (tick) | At least 32 characters | `# Required for the scheduled tick: secret the cron caller sends, at least 32 characters.` |
| `INVITE_HASH_SECRET` | `src/config/env.ts` (invites) | At least 32 characters | `# Required for invites: keyed-hash secret for invitee addresses, at least 32 characters.` |
| `POLAR_ACCESS_TOKEN` | `src/config/env.ts` (passes) | At least 16 characters | `# Required for pass checkout: Polar access token (sandbox first, see docs/ops/polar-setup.md).` |
| `POLAR_PRODUCT_CAMPAIGN_ID` | same | Non-empty | `# Required for pass checkout: Polar product id of the Campaign Pass.` |
| `POLAR_PRODUCT_FOUNDING_ID` | same | Non-empty | `# Required for pass checkout: Polar product id of the Founding Annual Pass.` |
| `POLAR_WEBHOOK_SECRET` | same | At least 16 characters | `# Required for the Polar webhook: signing secret.` |
| `YOUTUBE_API_KEY` | `src/config/env.ts` (live check) | Optional; blank means no check | `# Optional: YouTube Data API key for the live-post check. Blank disables the check.` |

All values must be set separately for local, preview, staging and production, and none may be committed.
The deploy checklist (`deploy.md`) says the secret names are "not yet confirmed". These nine are now confirmed by the stack's code. Update that sentence when the stack merges.

## Not checked

Variables read only by Playwright, Lighthouse or k6 config, by the host (Render) itself, or by a library's own defaults.
