# Staging runbook, tick caller, weekly backup (Ops)

**Lane:** ops · **Date:** 2026-12-07 · **Branch:** ops/staging-runbook · **Base:** main

## What changed and why
Prepared everything for staging on Render (ADR-033) that can be done without a Render account: `ops/cron/tick-call.sh` (calls the tick, prints one JSON log line), `ops/backup/weekly-backup.sh` (pg_dump to R2), `docs/ops/render.example.yaml` (example, not a root blueprint on purpose), `docs/ops/staging-runbook.md` (steps and empty record tables).

## What I ran and saw
- `tick-call.sh` against a local stand-in server: correct secret gave HTTP 200, exit 0, valid JSON; wrong secret gave 401, exit 1.
- `weekly-backup.sh` with `BACKUP_DRY_RUN=1` against local PostgreSQL 16: a 96 KB custom-format dump; `pg_restore --list` showed 36 table-data entries.
- `bash -n` on both scripts. `pnpm vitest run tests/invariants`: 77 passed.
- **Not done, because I cannot do it here:** stand up Render (no account), run k6 (no binary), confirm point-in-time recovery on a Render plan, upload to R2 (no credentials), prove a real 5-minute tick, create Polar products. Every record cell in the runbook is empty.

## Open issues and risks
- The app logs nothing when a tick succeeds; the caller's line is the proof. Backend may add `tick.completed`.
- `render.example.yaml` is unvalidated against Render's schema; the backup job's package install on Render's image is unverified.
- No real number (price, RAM, retention, p95) has been recorded for any item. H-01, H-02, H-03 and S-13 stay OPEN.

## Decisions needed
Founder: create the Render account, or tell me whether another person does steps 1 to 4 and 6. A machine with k6 for step 5.

## Next steps
Founder or an operator does the runbook steps and fills the tables. Then the Architect moves the go/no-go rows with the evidence.
