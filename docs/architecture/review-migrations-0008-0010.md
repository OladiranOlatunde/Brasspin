# Architect review: migrations 0008, 0009, 0010

**Date:** 6 December 2026. **Reviewed:** the migration SQL and schema files on `backend/passes` (which contains 0006 to 0010, stacked: #117 → #124 → #125). I read the SQL and the schema files. I did **not** run them against Postgres (no database here); the `db` job on each PR is the evidence for that. Verdicts are the Architect's advice. They are not an approval to merge.

## 0008 `post_live_check` (#117): approved

Adds nullable `live_checked_at` and `live_status` to `deliverable_posts`, with `live_status in ('live','not_live','unknown')`. Additive, nullable, no data migration, matches the 6 Dec ruling. No change needed.

## 0009 `invite_first` (#124): approved with changes

Matches ADR-038 on: token stored hashed and unique; email stored with a keyed hash; `status` includes `expired` (OQ-66 ruling); `send_count` 1 to 10; founder note 500 characters; partial unique index so one pending invite per address per offer; `invite_suppressions`; `canon_version` stored with the terms hash.

| # | Finding | Severity | What to do |
|---|---|---|---|
| 1 | **Design differs from ADR-038 section 2.2.** The ADR puts a deal in `invited` with `creator_id` NULL, which holds a slot. This migration does not touch `deals.creator_id` and stores `terms_snapshot` on the invite, so the deal can only be created at accept. No slot is held while an invite is pending. | Decision | The Backend variant is smaller (no nullable `creator_id`, no new deal rows for unaccepted invites). **Recommend accepting it** and amending ADR-038: the slot is taken atomically at accept (same `slots_filled + 1` update), and the 10-pending cap bounds how many invites can compete. The cost: an invite can reach "accept" and find the offer full; the accept page must say so plainly. The founder should acknowledge, since it changes where slots are held |
| 2 | The cap of 10 pending invites per offer is not enforced by the database. | Medium | Enforce in the service inside one transaction that locks the offer row (`select ... for update`), or the count races. Add a test with 11 simultaneous creates |
| 3 | `GRANT ... DELETE` on `deal_invites` and `invite_suppressions` to `bp_app`. The code comment says invites are never deleted. | Low | Drop `DELETE` from the grant (ADR-016 least privilege) |
| 4 | No column records why an invite ended (revoked by whom, `offer_closed`). | Low | The ADR puts it in `audit_log`. Confirm the service writes it |
| 5 | The deal that results from accept starts in `awaiting_confirmation` (R9). | Check | Confirm in the accept service test |

## 0010 `passes` (#125): changes required before merge (one blocker)

| # | Finding | Severity | What to do |
|---|---|---|---|
| 1 | **Contradicts ADR-039.** The check `passes_kind_columns_check` requires `deal_limit IS NULL` for `founding_annual`. The ruling is a 20-deal cap, stored on the row at purchase so a later config change does not alter a pass already sold. | **Blocker** | Change the check: annual requires `deal_limit IS NOT NULL` (set from `FOUNDING_ANNUAL_MAX_DEALS` at purchase), no `offer_id`. Since 0010 is unmerged, edit 0010 rather than adding 0011 |
| 2 | Webhook replay and out-of-order events. The existing `webhook_events` table on `main` (unique on provider and event id, `src/db/schema/platform.ts`) is used by the pass repository (`repository.drizzle.ts`, insert then mark processed), so a replayed event id is a no-op. I first thought this was missing; it is not. | OK | Confirm there is a test for `order.refunded` arriving before `order.paid` |
| 3 | `GRANT ... DELETE` on `passes` to `bp_app`. This is a billing record. | Medium | Drop `DELETE` |
| 4 | `founding_seat_number` is unique but nothing bounds it to `1..FOUNDING_ANNUAL_SEATS`. | Low | The service takes `pg_advisory_xact_lock` and counts (ADR-035 2.6). Add a check `founding_seat_number >= 1` at least. The upper bound stays in config, not SQL |
| 5 | `passes_one_open_annual_unique` (one pending or active annual pass per startup) and `passes_offer_id_unique` (one Campaign Pass per offer): correct. | OK | |
| 6 | `amount_cents integer` with `>= 0`, `currency = 'USD'`: correct for integer cents. | OK | |
| 7 | `reserved_until` supports the 30-minute seat hold. | OK | A tick step must release lapsed holds; confirm it exists in #126 or the tick |

## Other things found

- `backend/invite-first` text still calls its ADR "ADR-034 proposed". The ADR is **ADR-038, accepted**. One-line fix in the PR title and code comments.
- Migration order is linear 0006 to 0010 on this stack. `main` stops at 0005, so none of this can merge before #115. A new migration anywhere else must take 0011.
- The numbers 5, 20, 10 and 7 must come from `src/config/constants.ts`, not from SQL or service literals (`AGENTS.md` §4.6). I did not check the service code in this review.
