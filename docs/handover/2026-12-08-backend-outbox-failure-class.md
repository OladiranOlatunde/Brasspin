# Migration 0012: outbox failure class and sender indexes (PR #170)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/outbox-failure-class · **Base:** main

## What changed and why
Migration-only PR for the email outbox sender (#172). Adds `notifications_outbox.failure_class` with a format check, plus two partial indexes (due queued rows, sent rows). Renumbered from 0011 to 0012 after #169 merged 0011: the old outbox files were removed and `pnpm db:generate --name outbox_failure_class` regenerated the SQL, snapshot and journal entry after main's 0011 snapshot. Details and the `passes_kind_columns_check` snapshot drift finding: `docs/architecture/review-migration-0012-outbox-failure-class.md`.
## Files
`drizzle/0012_outbox_failure_class.sql`, `drizzle/meta/0012_snapshot.json`, `drizzle/meta/_journal.json`, `src/db/schema/platform.ts`, `docs/architecture/review-migration-0012-outbox-failure-class.md`.
## What I ran and saw
See the PR body.
## Open issues and risks
#172 carries the same migration files until this merges.
## Decisions needed
None.
## Next steps
Merge, then merge main into #172.
