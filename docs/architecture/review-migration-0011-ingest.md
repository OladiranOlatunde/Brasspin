# Review note: migration 0011 `ingest_rate_and_secret_rotation`

**Date:** 8 December 2026 · **Lane:** Backend 2 · **Branch:** `backend2/ingest-migration`. Migration-only PR that unblocks `POST /api/track/event` (PRD 10.6.2 ingest row, 10.6.3, 10.8.4, ruling 3 of 7 Dec).

## What it adds

| Object | Change | Why |
|---|---|---|
| `ingest_rate_windows` | New table. PK `(startup_id, window_start)`; `accepted_count`, `dropped_count` integers, both `>= 0`; FK to `startups`. | Ruling 3: 600 events per minute per startup, a 429 with `Retry-After`, and a dropped count the founder can see. The PRD has no table for this. One row per startup per fixed one-minute window; events over the limit are not stored, only counted here. |
| `pixel_sites.secret_prev_enc` | New nullable `bytea`. | PRD 10.8.4: after a rotation "the old key keeps working for 24 hours". The old secret needs somewhere to live. |
| `pixel_sites.secret_rotated_at` | New nullable `timestamptz`. | Marks when the 24 hours started. Both columns are null until the first rotation. |

## Checks

- Additive only: one new table, two nullable columns. No data migration, no destructive step, no change to an existing constraint.
- Grant: `GRANT SELECT, INSERT, UPDATE, DELETE ON ingest_rate_windows TO bp_app` in the file, in the form `migrations.test.ts` reads. DELETE is for pruning old windows; the table is not a ledger. `pixel_sites` already grants UPDATE to `bp_app`.
- `conversion_events` stays append-only (INSERT and SELECT only); no change.
- `secret_prev_enc` holds AES-256-GCM ciphertext like `secret_enc`; it is never selected by a public read.
- drizzle-kit also wanted to drop and re-add `passes_kind_columns_check` (the 0010 snapshot differs from the schema by whitespace only). I removed those two statements by hand; the constraint in the database is unchanged. Flagging it so the Architect can check that snapshot drift.
- Numbering: 0011 was the next free number on `origin/main`; no open PR (checked #137 to #168 file lists) adds a file under `drizzle/`.
- RLS (ADR-042): `ingest_rate_windows` is tenant-scoped by `startup_id`, but ingest uses the system path (no user). It belongs in the system-path policy group of the RLS work.

## Not run here

The migration is applied by the `db` tests in CI and locally (see the PR body for the counts I saw).
