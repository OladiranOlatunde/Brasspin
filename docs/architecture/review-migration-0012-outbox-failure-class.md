# Review note: migration 0012 `outbox_failure_class`

**Date:** 8 December 2026 · **Lane:** Backend 2 · **Branch:** `backend2/outbox-failure-class`. Migration-only PR that unblocks the email outbox sender (F-21 US-15, PR #172). It was numbered 0011 until #169 merged with 0011; it was regenerated with drizzle-kit as 0012 on top of main's 0011 snapshot.

## What it adds

| Object | Change | Why |
|---|---|---|
| `notifications_outbox.failure_class` | New nullable `text`, with `notifications_outbox_failure_class_check` (null, or `^[a-z][a-z0-9_]{0,39}$`). | The sender records a short machine class for a failed attempt, never the provider message. |
| `notifications_outbox_due_idx` | Partial btree on `send_after` where `status = 'queued'`. | The sender polls for due queued rows. |
| `notifications_outbox_sent_at_idx` | Partial btree on `sent_at` where `status = 'sent'`. | Retention pruning of sent rows. |

## Checks

- Additive only: one nullable column, one check, two indexes. No data migration, no destructive step.
- No new table, so no new grant; `bp_app` privileges on `notifications_outbox` are unchanged.
- Snapshot chain: `0012_snapshot.json` has `prevId` equal to the `id` of main's `0011_snapshot.json`. `pnpm db:generate` run again afterwards reports "No schema changes, nothing to migrate".

## Snapshot drift on `passes_kind_columns_check` (investigated)

- Not whitespace-only, as earlier notes said. The `0010_snapshot.json` text for the `founding_annual` branch reads `"deal_limit" is null`; `src/db/schema/passes.ts` and `drizzle/0010_passes.sql` read `"deal_limit" is not null` (changed by the ADR-039 commit ebd7ab0, which edited the schema and SQL but not the 0010 snapshot).
- The database is therefore unchanged: the constraint created by 0010 already has `is not null`. Only the 0010 snapshot was stale.
- #169 regenerated from that stale snapshot, drizzle-kit wanted a drop and re-add, and its author removed those statements. Main's `0011_snapshot.json` now carries the schema text (`is not null`), so the drift is gone from 0011 on. Regenerating here produced no drop/re-add, and it did not persist in 0012.
- Fix needed: none. The stale 0010 snapshot is history; do not edit it.
