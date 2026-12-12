# Migration 0011: ingest rate windows and pixel secret rotation (PR #TBD)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/ingest-migration · **Base:** main

## What changed and why
Migration-only PR for `POST /api/track/event` (next PR). Adds the table `ingest_rate_windows` (600 per minute per startup, founder-visible dropped count, ruling 3) and the columns `pixel_sites.secret_prev_enc` and `secret_rotated_at` (PRD 10.8.4: the old key works for 24 hours after rotation). Details and checks: `docs/architecture/review-migration-0011-ingest.md`.
## Files
`drizzle/0011_ingest_rate_and_secret_rotation.sql`, `drizzle/meta/0011_snapshot.json`, `drizzle/meta/_journal.json`, `src/db/schema/identity.ts`, `src/db/schema/tracking.ts`, `src/db/schema.test.ts`, `docs/architecture/review-migration-0011-ingest.md`.
## What I ran and saw
`pnpm lint` clean; `pnpm typecheck` clean; `pnpm test` with DATABASE_URL set: 168 files passed, 1 skipped; 6045 tests passed, 9 expected fail, 116 todo. CI not yet seen at time of writing.
## Open issues and risks
drizzle-kit wanted to re-create `passes_kind_columns_check` (snapshot drift, whitespace); removed by hand, database unchanged.
## Decisions needed
None.
## Next steps
Merge, then the ingest PR (`backend2/event-ingest`) rebases on it.
