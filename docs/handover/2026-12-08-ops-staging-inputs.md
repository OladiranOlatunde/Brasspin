# Staging inputs list and local backup check

**Lane:** ops · **Date:** 2026-12-08 · **Branch:** ops/staging-inputs-2026-12-08 · **Base:** main

## What changed and why
- `docs/ops/staging-runbook.md`: added the exact founder inputs still missing (Render account, R2 endpoint, bucket and key pair, `BACKUP_DATABASE_URL`, Polar sandbox products and webhook secret, k6 machines, app secrets) and the pending `bp_system` login with `DATABASE_SYSTEM_URL` (ADR-042, not to be created until the founder says yes). Added a table of what was measured locally.
- `docs/ops/render.example.yaml`: the web service listed 4 env vars; the app needs about 25. Every runtime variable in `.env.example` is now listed (`sync: false` for secrets, `"false"` for the board, applications and pass-checkout flags). Still an example, not validated against Render's schema.

## What I ran and saw
- `pnpm db:migrate` on an empty local database: success, 12 migrations, 41 tables.
- Backup dry run and restore drill: see the runbook table (115,102-byte dump, restore with no errors, 41 tables).
- Host probes: only npm reachable; Render, Polar sandbox and Cloudflare blocked by the agent proxy.
- NOT RUN: Render steps, R2 upload, k6, Polar sandbox, Lighthouse, DNS. Reason: no account, no credentials, no k6 binary, hosts blocked.

## Open issues and risks
- Every Record cell in the runbook is still empty; none of H-01, H-02, H-03 or S-13 can move to MET.
- The backup cron's `apt-get install postgresql-client awscli` is unverified on Render's image.

## Decisions needed
Founder: OK for the `bp_system` login (ADR-042); then Ops creates it and adds `DATABASE_SYSTEM_URL`.

## Next steps
Founder supplies inputs 1 to 4 and 6; Ops then runs steps 1 to 6 and records measured values only.
