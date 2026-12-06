# Data model baseline

**Status:** Baseline for review. Updated 3 December 2026 for founder rulings R1 to R16 and 4 December 2026 for R17 to R31 (`docs/adr/`). On 4 December 2026 it was compared with the Drizzle schema on `origin/main` (migrations 0000 to 0002); every difference is listed in section 13. Nothing here has been verified against a running database.
**Source:** PRD v1.3 §10.4.2 (base schema), §10.4.4 (v1.1 additions), §10.4.5 (v1.2 deltas), §10.4.6 (v1.3: none), §10.5 (state machines), §10.7 to §10.11.
**Rule:** this file restates the PRD, plus the changes the founder ordered in rulings R1 to R31. Each such change is marked **R<n>** and summarised in section 12, and none is written as a migration yet. Rulings R3, R6, R10 and R14 change PRD text and wait for founder change control (PRD §1.5). Where the PRD is silent, inconsistent or wrong and no ruling covers it, the item is listed in `open-questions.md` (OQ-xx) and left unresolved. Items an Architect **proposal** shapes (not a ruling) are labelled so.

## 1. Conventions (PRD §10.4.2, `AGENTS.md` §7)

- PostgreSQL 16. Primary keys are `uuid default gen_random_uuid()` unless marked `bigserial`.
- Enums are `text` with `CHECK` constraints.
- All timestamps are `timestamptz`, stored in UTC.
- **Money is `integer` cents, USD.** Columns holding money are marked **cents** below. No floats outside `lib/money.ts`.
- Email uses `citext` (`create extension if not exists citext`).
- Migrations are forward-only and append-only. Never edit an applied migration (PRD §10.4.4).
- Column lists below show the **merged** result of the base schema, the v1.1 additions and the v1.2 deltas, with the source of each late addition noted.

Notation: `NN` = not null. `FK` = foreign key. `UQ` = unique.

## 2. Entity relationships (PRD §10.4.1)

```
users 1--1 creators          users 1--* startups (V1: exactly 1 per founder)
startups 1--* offers 1--* applications *--1 creators
applications 1--0..1 deals   deals 1--* deliverables 1--* deliverable_posts 1--* metric_snapshots
deliverables 1--1 tracking_links 1--* click_events
startups 1--0..1 pixel_sites 1--* conversion_events *--0..1 tracking_links
deals 1--* settlements (versioned) 1--* payment_confirmations
deals 1--0..1 receipts          offers 1--* offer_payments
all state changes -> audit_log   integrity_flags attach to any entity
```

PRD object mapping: campaign = `offers`; creator = `creators`; deal = `deals`; content_asset = `deliverables` + `deliverable_posts`; campaign_result = `metric_snapshots` + `conversion_events` + `settlements`.

Tables the PRD defines: **32** (26 in the base schema, 5 added in v1.1, 1 added in v1.2). The Auth.js adapter tables (`accounts`, `sessions`, `verification_tokens`) are created by the adapter and are not specified in the PRD (OQ-48).

## 3. Table summary

| # | Table | Purpose | Added in | Owns a state machine? |
|---|---|---|---|---|
| 1 | `users` | Shared identity; founder and/or creator flags | base | `status` (values only) |
| 2 | `startups` | Founder's startup (one per owner) | base | No |
| 3 | `pixel_sites` | Pixel and server-event site keys | base | No |
| 4 | `creators` | Creator profile | base | No |
| 5 | `social_accounts` | Creator handles and verification level | base | `verification` (values only) |
| 6 | `offers` | Campaign / listing | base | **Offer** (§5.1) |
| 7 | `offer_payments` | $39 listing payments (Polar) | base | `status` (values only) |
| 8 | `applications` | Creator application to an offer | base | **Application** (§5.2) |
| 9 | `deals` | Accepted work, frozen terms | base | **Deal** (§5.3) |
| 10 | `deliverables` | Units of work in a deal | base | **Deliverable** (§5.4) |
| 11 | `deliverable_posts` | Cross-posts of one deliverable | base | No |
| 12 | `tracking_links` | One link per deliverable | base | No |
| 13 | `click_events` | Link-page and redirect telemetry | base | No |
| 14 | `conversion_events` | Pixel and server conversion events | base | No |
| 15 | `metric_snapshots` | View counts per post | base | No |
| 16 | `evidence_uploads` | Screenshot evidence (R2 keys) | base | No |
| 17 | `settlements` | Versioned statements | base | Statement and payment (§5.5, append-only) |
| 18 | `payment_confirmations` | Payment handshake records | base | Statement and payment (§5.5, append-only) |
| 19 | `receipts` | Signed, hash-protected receipts | base | No (visibility flags and `voided_at` only) |
| 20 | `reliability_events` | Creator and founder reliability events | base | No |
| 21 | `alert_subscriptions` | Public creator alert subscribers | base | No |
| 22 | `notifications_outbox` | Email outbox | base | `status` (values only) |
| 23 | `webhook_events` | Provider webhook ledger | base | No |
| 24 | `integrity_flags` | Integrity-rule flags | base | `status` (values only) |
| 25 | `reports` | User reports | base | `status` (no CHECK) |
| 26 | `audit_log` | Append-only transition and action log | base | No |
| 27 | `stripe_connections` | Founder's read-only Stripe key | v1.1 | `status` (values only) |
| 28 | `purchases` | Verified purchases carrying a creator code | v1.1 | `status` (values only) |
| 29 | `bonus_unlocks` | Ladder tiers reached (derived) | v1.1 | `state` (values only) |
| 30 | `deal_feedback` | One-tap feedback chips | v1.1 | No |
| 31 | `claim_tokens` | Seeded-draft claim tokens | v1.1 | No |
| 32 | `deadline_extensions` | Deliverable deadline extension requests | v1.2 | `status` (values only) |
| 33 | `rate_limit_counters` | Sign-in rate-limit counts (R15; shape is a proposal; **not on main**) | R15 | No |
| 34 | `accounts` | Auth.js adapter: linked provider accounts (**on main, not in the PRD**) | migration 0002 | No |
| 35 | `sessions` | Auth.js adapter: database sessions (**on main, not in the PRD**) | migration 0002 | No |
| 36 | `verification_tokens` | Auth.js adapter: magic-link tokens (**on main, not in the PRD**) | migration 0002 | No |

"Values only" means the PRD lists allowed values but does not define transitions. See §6.

## 4. Tables

### 4.1 `users`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK, default `gen_random_uuid()` | |
| `email` | citext | NN, UQ | |
| `email_verified_at` | timestamptz | null | |
| `name` | text | null | |
| `is_founder` | boolean | NN, default false | |
| `is_creator` | boolean | NN, default false | |
| `status` | text | NN, default `'active'` | CHECK in (`active`, `suspended`) |
| `adult_attested_at` | timestamptz | null | |
| `created_at` | timestamptz | NN, default `now()` | |
| `deleted_at` | timestamptz | null | |

Keys: PK `id`; UQ `email`.

### 4.2 `startups`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `owner_user_id` | uuid | NN, FK `users(id)` | |
| `slug` | text | NN, UQ | |
| `name` | text | NN | CHECK length 2 to 80 |
| `website_url` | text | NN | |
| `pitch` | text | null | CHECK length <= 120 |
| `logo_key` | text | null | R2 object key |
| `country` | text | null | |
| `founding_partner_number` | int | null, UQ | Comment says 1..30; no CHECK in the PRD (OQ-23) |
| `created_at` | timestamptz | NN, default `now()` | |
| `median_reply_hours` | numeric(6,1) | null | v1.1; derived, refreshed by tick T20 |

Keys: PK `id`; FK `owner_user_id`; UQ `slug`; UQ `founding_partner_number`; unique index `startups_one_per_owner(owner_user_id)`.

### 4.3 `pixel_sites`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `startup_id` | uuid | NN, UQ, FK `startups(id)` | One site per startup |
| `site_id` | text | NN, UQ | Public id, for example `bp_site_9f3k...` |
| `domains` | text[] | NN | CHECK cardinality 1 to 3 (C-34) |
| `secret_enc` | bytea | NN | AES-256-GCM; used for HMAC server events |
| `verified_at` | timestamptz | null | |
| `last_event_at` | timestamptz | null | |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.4 `creators`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `user_id` | uuid | NN, UQ, FK `users(id)` | |
| `handle` | text | NN, UQ | CHECK `~ '^[a-z0-9-]{3,30}$'` |
| `display_name` | text | NN | |
| `bio` | text | null | CHECK length <= 280 |
| `niches` | text[] | NN, default `'{}'` | |
| `languages` | text[] | NN, default `'{}'` | Also added again by the v1.1 delta (OQ-35) |
| `country` | text | null | |
| `created_at` | timestamptz | NN, default `now()` | |
| `formats` | text[] | NN, default `'{}'` | v1.1 |
| `audience_countries` | text[] | NN, default `'{}'` | v1.1; CHECK cardinality <= 3 |
| `active_deals_band` | text | null | v1.1; CHECK in (`0-2`, `3-5`, `6+`) |

### 4.5 `social_accounts`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `creator_id` | uuid | NN, FK `creators(id)` | |
| `platform` | text | NN | CHECK in (`youtube`, `tiktok`, `instagram`, `x`) |
| `handle` | text | NN | |
| `platform_user_id` | text | null | For example YouTube channelId when verified |
| `verification` | text | NN, default `'self_reported'` | CHECK in (`self_reported`, `code_verified`, `oauth_verified`) |
| `verify_code` | text | null | |
| `verified_at` | timestamptz | null | |
| `created_at` | timestamptz | NN, default `now()` | |
| `median_views_last10` | int | null | v1.1; derived |
| `median_views_source` | text | null | v1.1; CHECK in (`youtube_api`, `creator_reported`) |

Keys: UQ `(platform, handle)`.

### 4.6 `offers`

State machine: **Offer** (§5.1). Money inside `terms` (jsonb) is in integer cents: `baseCents`, `totalCapCents`, bonus `capCents`, tier `amountCents`.

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `startup_id` | uuid | NN, FK `startups(id)` | |
| `slug` | text | NN, UQ | |
| `status` | text | NN, default `'draft'` | CHECK in (`draft`, `pending_payment`, `live`, `paused`, `filled`, `expired`, `closed`) |
| `title` | text | null while `draft`; NN once published (R3) | CHECK length 5 to 100. Prefilled from `startups.name`, editable (R3). Bounds still OQ-10 |
| `product_url` | text | null while `draft`; NN once published (R3) | Format-only check; never fetched (R4) |
| `objective` | text | null while `draft`; NN once published (R3) | CHECK in (`signups`, `trials`, `purchases`, `ugc_assets`, `traffic`) |
| `deliverable_type` | text | null while `draft`; NN once published (R3) | CHECK in (`ugc_production`, `sponsored_distribution`, `affiliate`, `hybrid`) |
| `audience_problem` | text | null while `draft`; NN once published (R3) | CHECK length <= 600 |
| `must_show` | text | null while `draft`; NN once published (R3) | CHECK length <= 400 |
| `no_go` | text | null while `draft`; NN once published (R3) | CHECK length <= 400 |
| `angle_cards` | jsonb | NN, default `'[]'` | CHECK array length <= 3 (C-15) |
| `content_formats` | text[] | NN, default `'{}'` | |
| `target_regions` | text[] | NN, default `'{}'` | |
| `target_languages` | text[] | NN, default `'{}'` | |
| `platforms` | text[] | null while `draft`; NN once published (R3) | CHECK cardinality >= 1 (passes on NULL) |
| `min_followers` | int | null | |
| `follower_min_is_required` | boolean | NN, default false | |
| `beginner_friendly` | boolean | NN, default false | |
| `usage_rights` | jsonb | null while `draft`; NN once published (R3) | `{organic_repost, paid_ads_days, spark_code, cross_post, collab_post}` |
| `terms` | jsonb | null while `draft`; NN once published (R3) | Terms (PRD Appendix E), validated by Zod and `validateTerms`. **Money in cents.** |
| `measurement_days` | smallint | NN, default 14 | CHECK in (7, 14, 30) |
| `attribution_days` | smallint | NN, default 14 | CHECK in (7, 14, 30) |
| `slots_total` | smallint | null while `draft`; NN once published (R3) | CHECK 1 to 10 |
| `slots_filled` | smallint | NN, default 0 | CHECK 0 to 10 |
| `require_draft_link` | boolean | NN, default false | |
| `disclosure_required` | boolean | NN, default true | CHECK (`disclosure_required`), so always true |
| `link_mode` | text | NN, default `'wrapper'` | CHECK in (`wrapper`, `direct`) |
| `coupon_code` | text | null | |
| `is_founding_listing` | boolean | NN, default false | |
| `listing_starts_at` | timestamptz | null | |
| `listing_ends_at` | timestamptz | null | |
| `extension_used` | boolean | NN, default false | |
| `created_at` | timestamptz | NN, default `now()` | |
| `wrapper_headline` | text | null | v1.1; CHECK length <= 120 |
| `wrapper_subheadline` | text | null | v1.1; CHECK length <= 120 |
| `demo_video_url` | text | null | v1.1; host must be in C-36 |
| `cta_label` | text | NN, default `'Try it'` | v1.1; CHECK length <= 24 |
| `suggested_cta` | text | null | v1.1; CHECK length <= 160 |
| `product_in_first_15s` | boolean | NN, default false | v1.1 |
| `experiment_mode` | boolean | NN, default false | v1.1 |
| `payout_schedule` | text | NN, default `'on_completion'` | v1.1; CHECK in (`on_completion`, `batch`) |
| `payout_batch_size` | smallint | null | v1.1; CHECK 2 to 10 |
| `equity_discussion` | boolean | NN, default false | v1.1; label only; never in Terms |
| `proof_links` | jsonb | NN, default `'[]'` | v1.1; CHECK array length <= 8 (C-48) |
| `uses_promo_codes` | boolean | NN, default false | v1.1 |
| `coupon_text` | text | null | v1.1; CHECK length <= 80 |
| `is_featured` | boolean | NN, default false | v1.1 |
| `featured_until` | timestamptz | null | v1.1 |
| `commercial_source` | text | null | v1.1; CHECK in (`stripe`, `server`); required if Terms has a customer or revenue ladder |
| `product_state` | text | null | v1.2; CHECK in (`live`, `beta`, `waitlist`, `limited`) |
| `known_limitations` | text | null | v1.2; CHECK length <= 400 |
| `account_type` | text | NN, default `'creator_own'` | v1.2; CHECK in (`creator_own`, `dedicated`, `series`) |
| `payment_due_days` | smallint | NN, default 14 | v1.2; CHECK in (7, 14, 30) |
| `rights_detail` | jsonb | NN, default `'{}'` | v1.2; `{platforms, duration_days, territory, edit_allowed, starts_at, ends_at, whitelisting_agreed}` |
| `fit_answers` | jsonb | null | v1.2; five fit-check answers; advisory only |
| `publish_authority_ack_at` | timestamptz | null | v1.2 |

Keys and checks: PK `id`; FK `startup_id`; UQ `slug`; table CHECK `slots_filled <= slots_total`; index `offers_live(status, listing_ends_at)`.

**R3 check.** Table CHECK `offers_published_complete_check`: `status = 'draft'` or all eleven columns marked "NN once published" are non-null. "Published" is every status other than `draft`, including `pending_payment` (Architect's reading; ADR-004). `slug` stays NOT NULL, so a draft needs a provisional slug (OQ-51). Concurrent-edit detection still has no column (OQ-15).

Business rules the schema does not enforce (they live in `validateTerms` and transition guards): UGC deals have no performance ladders (D-34); a commercial ladder requires `commercial_source` (D-17); base is at least `MIN_BASE_CENTS` (C-16) for every offer, with no rev-share-only exemption (R6); every tiered ladder has strictly increasing thresholds and non-decreasing amounts (R10).

### 4.7 `offer_payments`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `offer_id` | uuid | NN, FK `offers(id)` | |
| `polar_checkout_id` | text | null, UQ | |
| `polar_order_id` | text | null, UQ | |
| `amount_cents` | int | NN | **cents.** Expected 3900 (C-02). No CHECK in the PRD (OQ-40) |
| `currency` | text | NN, default `'USD'` | |
| `status` | text | NN | CHECK in (`created`, `paid`, `refunded`, `failed`) |
| `paid_at` | timestamptz | null | |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.8 `applications`

State machine: **Application** (§5.2).

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `offer_id` | uuid | NN, FK `offers(id)` | |
| `creator_id` | uuid | NN, FK `creators(id)` | |
| `pitch` | text | NN | CHECK length <= 500 |
| `uses_product` | text | NN | CHECK in (`yes`, `no`, `tried`) |
| `uses_note` | text | null | CHECK length <= 200 |
| `work_links` | text[] | NN, default `'{}'` | |
| `platform` | text | NN | No CHECK (OQ-16) |
| `social_account_id` | uuid | null, FK `social_accounts(id)` | |
| `active_deals_self_reported` | text | null | CHECK in (`0-2`, `3-5`, `6+`) |
| `status` | text | NN, default `'submitted'` | CHECK in (`submitted`, `accepted`, `declined`, `withdrawn`, `auto_closed`) |
| `decided_at` | timestamptz | null | |
| `created_at` | timestamptz | NN, default `now()` | |
| `comprehension_note` | text | null | v1.2; CHECK length <= 200 |

Keys: UQ `(offer_id, creator_id)`.

### 4.9 `deals`

State machine: **Deal** (§5.3). `terms_snapshot` holds money in cents.

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `offer_id` | uuid | NN, FK `offers(id)` | |
| `application_id` | uuid | null, UQ, FK `applications(id)` | Null for free rebooks |
| `rebooked_from_deal_id` | uuid | null, FK `deals(id)` | |
| `startup_id` | uuid | NN, FK `startups(id)` | |
| `creator_id` | uuid | NN, FK `creators(id)` | **Proposed (ADR-038, not approved):** nullable while `status = 'invited'`, with a CHECK that requires it in every other status, so an invite can exist before the creator has an account |
| `status` | text | NN, default `'awaiting_confirmation'` (R9) | v1.2 CHECK in (`invited`, `awaiting_confirmation`, `expired_unconfirmed`, `active`, `measuring`, `awaiting_founder_review`, `statement_issued`, `paid_marked`, `completed`, `completed_unacknowledged`, `disputed`, `cancelled`, `lapsed`). The PRD default was `active`; R9 changes it. Free rebooks set `invited` explicitly |
| `terms_snapshot` | jsonb | NN | Frozen at acceptance. **Money in cents.** |
| `terms_hash` | text | NN | Must equal hash of `terms_snapshot` at settlement (INV-13) |
| `founder_decision_accept_reported` | boolean | null | Null until decided |
| `measurement_days` | smallint | NN | |
| `attribution_days` | smallint | NN | |
| `settle_after` | timestamptz | null | Comment says "last post + measurement window"; C-52 says last window end plus grace (OQ-47) |
| `review_deadline` | timestamptz | null | |
| `accepted_at` | timestamptz | NN, default `now()` | |
| `created_at` | timestamptz | NN, default `now()` | |
| `angle_index` | smallint | null | v1.1; null = creator's own |
| `promo_code` | text | null | v1.1 |
| `hook_line` | text | null | v1.1; CHECK length <= 90 (C-39) |
| `link_mode` | text | NN, default `'wrapper'` | v1.1; CHECK in (`wrapper`, `direct`) |
| `founder_note` | text | null | v1.1; CHECK length <= 500 |
| `kit_version` | int | NN, default 1 | v1.1 |
| `confirm_by` | timestamptz | null | v1.2 (F-47) |
| `confirmed_at` | timestamptz | null | v1.2 (F-47) |

Keys and indexes: PK `id`; UQ `application_id`; index `deals_due(status, settle_after)`; unique index `deals_promo_unique(startup_id, lower(promo_code)) where promo_code is not null and status not in ('cancelled')`.

### 4.10 `deliverables`

State machine: **Deliverable** (§5.4).

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deal_id` | uuid | NN, FK `deals(id)` | |
| `seq` | smallint | NN | |
| `title` | text | NN | |
| `due_at` | timestamptz | NN | |
| `status` | text | NN, default `'pending'` | CHECK in (`pending`, `draft_submitted`, `changes_requested`, `draft_approved`, `posted`, `fix_requested`, `approved`, `rejected`, `lapsed`, `cancelled`) |
| `draft_url` | text | null | |
| `first_posted_at` | timestamptz | null | Starts the measurement window (§10.7.4) |
| `approved_at` | timestamptz | null | |
| `fix_requested_at` | timestamptz | null | |
| `overdue_flagged_at` | timestamptz | null | |

Keys: UQ `(deal_id, seq)`.

### 4.11 `deliverable_posts`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deliverable_id` | uuid | NN, FK `deliverables(id)` | Cross-posts of the **same** deliverable |
| `platform` | text | NN | CHECK in (`youtube`, `tiktok`, `instagram`, `x`, `other`) |
| `url` | text | NN | https only; host allowlist |
| `platform_post_id` | text | null | |
| `owner_verified` | boolean | NN, default false | |
| `posted_at` | timestamptz | NN | |
| `disclosure_attested` | boolean | NN | |

Keys: UQ `(deliverable_id, url)`.

### 4.12 `tracking_links`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deliverable_id` | uuid | NN, UQ, FK `deliverables(id)` | |
| `code` | text | NN, UQ | v1.2 CHECK `~ '^[a-z0-9][a-z0-9-]{2,39}$'` replaces the base Crockford base32 8-character check. Collisions get a numeric suffix |
| `destination_url` | text | NN | |
| `revoked_at` | timestamptz | null | |
| `created_at` | timestamptz | NN, default `now()` | |

R17 (ADR-018): rows are created when the creator confirms the terms, not when the founder accepts.

### 4.13 `click_events`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | bigserial | PK | |
| `link_id` | uuid | NN, FK `tracking_links(id)` | |
| `occurred_at` | timestamptz | NN, default `now()` | |
| `ip_hash` | text | NN | `sha256(ip + daily salt)`. Raw IPs are never stored |
| `ua_class` | text | NN | CHECK in (`browser`, `bot`, `preview`, `unknown`) |
| `is_unique` | boolean | NN | Per C-20 |
| `excluded_reason` | text | null | |
| `kind` | text | NN, default `'outbound_click'` | v1.1; CHECK in (`view`, `video_play`, `coupon_copied`, `outbound_click`, `direct_click`) |
| `click_token` | text | null, UQ | v1.2; minted on outbound and direct clicks only |

Keys: PK `id`; index `click_events_link(link_id, occurred_at)`. Append-only.

### 4.14 `conversion_events`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | bigserial | PK | |
| `site_id` | text | NN | Not an FK to `pixel_sites.site_id` |
| `startup_id` | uuid | NN, FK `startups(id)` | |
| `link_id` | uuid | null, FK `tracking_links(id)` | Resolved from `click_token` (v1.2) |
| `event_id` | text | NN | |
| `event_type` | text | NN | CHECK in (`signup`, `trial`, `purchase`, `verify`, `ping`) |
| `occurred_at` | timestamptz | NN | |
| `received_at` | timestamptz | NN, default `now()` | |
| `source` | text | NN | CHECK in (`pixel`, `server`) |
| `user_ref` | text | null | Opaque id the founder chooses |
| `email_sha256` | text | null | Server path only |
| `value_cents` | int | null | **cents.** Net of tax. No CHECK (OQ-40) |
| `excluded_reason` | text | null | Null means counted |
| `click_token` | text | null, FK `click_events(click_token)` | v1.2 |
| `evidence_class` | text | null | v1.2 (see §7) |

Keys and indexes: UQ `(site_id, event_id)`; index `conversion_events_link(link_id, event_type) where excluded_reason is null`; unique index `conversion_dedupe(link_id, click_token, event_type) where click_token is not null`. Append-only.

### 4.15 `metric_snapshots`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `post_id` | uuid | NN, FK `deliverable_posts(id)` | |
| `taken_at` | timestamptz | NN, default `now()` | |
| `views` | bigint | NN | CHECK >= 0 |
| `source` | text | NN | CHECK in (`api`, `creator_reported`) |
| `verification` | text | NN | CHECK in (`verified`, `creator_reported`) |
| `raw` | jsonb | null | |
| `evidence_class` | text | null | v1.2 |

### 4.16 `evidence_uploads`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deliverable_id` | uuid | NN, FK `deliverables(id)` | |
| `uploader_user_id` | uuid | NN, FK `users(id)` | |
| `file_key` | text | NN | R2 object key |
| `mime` | text | NN | |
| `bytes` | int | NN | CHECK <= 5242880 (C-19) |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.17 `settlements`

Append-only. Versioned statements. State: Statement and payment (§5.5).

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deal_id` | uuid | NN, FK `deals(id)` | |
| `version` | smallint | NN | |
| `terms_hash` | text | NN | |
| `inputs` | jsonb | NN | Metrics and decision used |
| `inputs_hash` | text | NN | SHA-256 of canonical JSON (INV-09) |
| `lines` | jsonb | NN | Statement lines. **Money in cents.** Sum must equal `total_cents` (INV-02) |
| `base_cents` | int | NN | **cents** |
| `bonus_cents` | int | NN | **cents** |
| `total_cents` | int | NN | **cents.** Must be <= `terms_snapshot.totalCapCents` (INV-03) |
| `excluded_would_add_cents` | int | NN, default 0 | **cents** |
| `revision_reason` | text | null | |
| `issued_at` | timestamptz | NN, default `now()` | |

Keys: UQ `(deal_id, version)`.

### 4.18 `payment_confirmations`

Append-only.

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `settlement_id` | uuid | NN, FK `settlements(id)` | |
| `kind` | text | NN | CHECK in (`founder_marked_paid`, `creator_acknowledged`, `creator_disputed`, `auto_unacknowledged`) |
| `actor_user_id` | uuid | null, FK `users(id)` | |
| `method` | text | null | |
| `reference` | text | null | |
| `amount_cents` | int | null | **cents.** Amount the founder says was paid |
| `reason` | text | null | |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.19 `receipts`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deal_id` | uuid | NN, UQ, FK `deals(id)` | |
| `settlement_id` | uuid | NN, FK `settlements(id)` | |
| `is_public` | boolean | NN, default false | Creator controls |
| `allow_search_engines` | boolean | NN, default false | Creator controls |
| `show_spend` | boolean | NN, default false | Founder controls |
| `payload` | jsonb | NN | Canonical receipt data. **May contain money in cents** |
| `content_hash` | text | NN | |
| `voided_at` | timestamptz | null | Operator action |
| `created_at` | timestamptz | NN, default `now()` | |

Append-only, except `is_public`, `show_spend`, `allow_search_engines` and `voided_at`. R9: a receipt is also written when a `disputed` deal is resolved (proposal awaiting confirmation, OQ-54); `deal_id` is still unique because a disputed deal has none.

### 4.20 `reliability_events`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | bigserial | PK | |
| `subject_type` | text | NN | CHECK in (`creator`, `founder`) |
| `subject_id` | uuid | NN | Polymorphic; no FK |
| `kind` | text | NN | CHECK in (`missed_deadline`, `cancelled_after_accept`, `no_response_7d`, `payment_overdue`, `dispute_raised`, `completed_on_time`, `completed_late`) |
| `deal_id` | uuid | null, FK `deals(id)` | |
| `occurred_at` | timestamptz | NN, default `now()` | |

Events only. No automatic suspension (D-12, D-24).

### 4.21 `alert_subscriptions`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `email` | citext | NN, UQ | |
| `niches` | text[] | NN, default `'{}'` | |
| `consent_at` | timestamptz | NN | |
| `confirmed_at` | timestamptz | null | |
| `unsubscribed_at` | timestamptz | null | |
| `token` | text | NN, UQ | |

### 4.22 `notifications_outbox`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `idempotency_key` | text | NN, UQ | For example `E-15:deal:<id>:v1` |
| `to_email` | citext | NN | |
| `template` | text | NN | |
| `payload` | jsonb | NN | |
| `send_after` | timestamptz | NN, default `now()` | |
| `status` | text | NN, default `'queued'` | CHECK in (`queued`, `sent`, `failed`, `suppressed`) |
| `attempts` | smallint | NN, default 0 | Max 3, exponential backoff (T15) |
| `sent_at` | timestamptz | null | |
| `provider_message_id` | text | null | |

### 4.23 `webhook_events`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `provider` | text | NN | |
| `event_id` | text | NN | |
| `received_at` | timestamptz | NN, default `now()` | |
| `processed_at` | timestamptz | null | Unprocessed for more than 15 minutes raises INV-07 |
| `payload` | jsonb | NN | |

Keys: UQ `(provider, event_id)`.

### 4.24 `integrity_flags`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `rule_code` | text | NN | For example `IR-10` |
| `severity` | text | NN | CHECK in (`low`, `medium`, `high`) |
| `entity_type` | text | NN | |
| `entity_id` | uuid | NN | Cannot reference `bigserial` entities (OQ-41) |
| `details` | jsonb | NN, default `'{}'` | |
| `status` | text | NN, default `'open'` | CHECK in (`open`, `cleared`, `confirmed`) |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.25 `reports`

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `reporter_user_id` | uuid | null, FK `users(id)` | |
| `entity_type` | text | NN | |
| `entity_id` | uuid | NN | |
| `reason` | text | NN | CHECK length <= 500 |
| `status` | text | NN, default `'open'` | **No CHECK** in the PRD (OQ-44) |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.26 `audit_log`

Append-only.

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | bigserial | PK | |
| `actor_user_id` | uuid | null | No FK |
| `actor_kind` | text | NN | CHECK in (`user`, `system`, `operator`) |
| `action` | text | NN | For example `deal.transition`, `settlement.issue` |
| `entity_type` | text | NN | |
| `entity_id` | uuid | null | |
| `before` | jsonb | null | |
| `after` | jsonb | null | |
| `request_id` | text | null | |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.27 `stripe_connections` (v1.1)

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `startup_id` | uuid | NN, UQ, FK `startups(id)` | One per startup |
| `key_ciphertext` | bytea | NN | Restricted read-only key, envelope-encrypted. Never selectable by the application role except through the sync job's service role |
| `key_last4` | text | NN | |
| `status` | text | NN | CHECK in (`active`, `invalid`, `revoked`) |
| `verified_at` | timestamptz | null | |
| `last_sync_at` | timestamptz | null | |
| `last_error` | text | null | |
| `show_verified_revenue` | boolean | NN, default false | |
| `revenue_display` | text | NN, default `'band'` | CHECK in (`band`, `exact`) |
| `created_at` | timestamptz | NN, default `now()` | |

### 4.28 `purchases` (v1.1)

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deal_id` | uuid | NN, FK `deals(id)` | |
| `startup_id` | uuid | NN, FK `startups(id)` | |
| `source` | text | NN | CHECK in (`stripe`, `server`) |
| `external_id` | text | NN | Payment intent, invoice or event id |
| `customer_ref` | text | NN | Hashed customer identifier |
| `amount_cents` | int | NN | **cents.** CHECK >= 0. Net of tax |
| `refunded_cents` | int | NN, default 0 | **cents.** CHECK >= 0 |
| `currency` | text | NN, default `'usd'` | CHECK = `'usd'` (lower case; `offer_payments` uses upper case, OQ-40) |
| `occurred_at` | timestamptz | NN | |
| `hold_until` | timestamptz | NN | `occurred_at` + `REFUND_HOLD_DAYS` (C-37) |
| `status` | text | NN, default `'qualifying'` | CHECK in (`qualifying`, `verified`, `refunded`, `disputed`, `excluded`) |
| `excluded_reason` | text | null | |
| `evidence_class` | text | null | v1.2 |

Keys and indexes: UQ `(startup_id, source, external_id)`; index `purchases_deal(deal_id, status)`.

### 4.29 `bonus_unlocks` (v1.1)

Derived: one row per ladder tier reached. Recomputed by tick T18 via `escalatorProgress`.

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deal_id` | uuid | NN, FK `deals(id)` | |
| `ladder` | text | NN | CHECK in (`views`, `customers`, `revenue`) |
| `tier_index` | smallint | NN | |
| `amount_cents` | int | NN | **cents** |
| `state` | text | NN | CHECK in (`pending`, `qualifying`, `verified`, `disputed`, `payable`, `paid`) |
| `first_reached_at` | timestamptz | NN, default `now()` | |
| `notified_at` | timestamptz | null | |

Keys: UQ `(deal_id, ladder, tier_index)`.

### 4.30 `deal_feedback` (v1.1)

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deal_id` | uuid | NN, FK `deals(id)` | |
| `from_role` | text | NN | CHECK in (`founder`, `creator`) |
| `chip_1` | boolean | null | |
| `chip_2` | boolean | null | |
| `chip_3` | boolean | null | |
| `created_at` | timestamptz | NN, default `now()` | |

Keys: UQ `(deal_id, from_role)`. Private; counts become public at C-43 (3 responses). Readable only by the author until aggregated into a view.

### 4.31 `claim_tokens` (v1.1)

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `offer_id` | uuid | NN, FK `offers(id)` | |
| `token_hash` | text | NN, UQ | |
| `target_email_hash` | text | NN | |
| `expires_at` | timestamptz | NN | C-44, 14 days |
| `claimed_by` | uuid | null, FK `users(id)` | |
| `claimed_at` | timestamptz | null | |
| `suppressed` | boolean | NN, default false | |

### 4.32 `deadline_extensions` (v1.2)

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deliverable_id` | uuid | NN, UQ, FK `deliverables(id)` | One request per deliverable |
| `requested_days` | smallint | NN | CHECK 1 to 7 (C-54) |
| `status` | text | NN | CHECK in (`requested`, `granted`, `declined`, `auto_granted`) |
| `requested_at` | timestamptz | NN, default `now()` | |
| `decided_at` | timestamptz | null | |

### 4.33 `rate_limit_counters` (R15)

R15 ordered a Postgres counter for sign-in rate limiting (ADR-016). **The columns are an Architect proposal** for Backend to confirm at the schema PR. Limits are 5 per hour per email and 20 per hour per IP (PRD §11.3), read from config (no C-xx exists yet).

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `key` | text | NN | Keyed hash of scope and value, for example HMAC of `signin_email:` plus the lower-cased email. Raw email and IP are never stored |
| `window_start` | timestamptz | NN | Start of the hour |
| `count` | integer | NN, default 0 | CHECK >= 0 |

Keys: PK `(key, window_start)`. Increment with one atomic `insert ... on conflict do update`. **Not append-only**: the application role needs `UPDATE` and `DELETE`. Old rows are purged (mechanism open; a new tick step is a PRD §10.11 change).

### 4.34 `accounts` (on main; Auth.js adapter, not in the PRD)

Source: `drizzle/0002_auth_adapter.sql` and `src/db/schema/auth.ts`. Compare OQ-48 for the mapping between the Auth.js adapter and the PRD `users` table.

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `user_id` | uuid | NN, FK `users(id)`, on delete cascade | |
| `type` | text | NN | |
| `provider` | text | NN | |
| `provider_account_id` | text | NN | |
| `refresh_token` | text | null | |
| `access_token` | text | null | |
| `expires_at` | integer | null | |
| `token_type` | text | null | |
| `scope` | text | null | |
| `id_token` | text | null | |
| `session_state` | text | null | |

Keys: composite PK `(provider, provider_account_id)`. Holds provider tokens: the runtime role should not expose them to any route (open: OQ-49).

### 4.35 `sessions` (on main; Auth.js adapter, not in the PRD)

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `session_token` | text | PK | |
| `user_id` | uuid | NN, FK `users(id)`, on delete cascade | |
| `expires` | timestamptz | NN | |

Keys: PK `session_token`. QA finding F-02: the account status is checked at sign-in only, so a suspended account keeps a valid row here until it expires.

### 4.36 `verification_tokens` (on main; Auth.js adapter, not in the PRD)

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `identifier` | text | NN | |
| `token` | text | NN | |
| `expires` | timestamptz | NN | |

Keys: composite PK `(identifier, token)`. No foreign key.

## 5. State machines (PRD §10.5)

Rule (PRD §10.5, `AGENTS.md` §4.5): every transition is a **named function** that validates the guard, writes the row and an `audit_log` row in one transaction, and enqueues any email through the outbox (idempotency key = template + entity + version). No direct `UPDATE ... SET status`. The browser never decides a transition.

Constants referenced come from `/lib/config.ts` (PRD §10.3).

### 5.1 Offer (owner table: `offers.status`)

States: `draft`, `pending_payment`, `live`, `paused`, `filled`, `expired`, `closed`.

| From | To | Actor | Guard | Side effects |
|---|---|---|---|---|
| `draft` | `live` | Founder | `validateTerms` ok; free slot claimed (founding) or no payment needed; pixel verified if conversion bonus | Slug final; listing dates set; E-02 |
| `draft` | `pending_payment` | Founder | `validateTerms` ok; no free slot | Polar checkout created |
| `pending_payment` | `live` | Webhook | Event verified; amount = 3900 | `offer_payments.status = paid`; E-02 |
| `pending_payment` | `draft` | Tick T14 | Older than 7 days (C-33) | Checkout expired |
| `live` | `paused` | Founder, operator, refund | | |
| `paused` | `live` | Resume | | |
| `live` | `filled` | System | `slots_filled = slots_total` | |
| `live`, `filled` | `expired` | Tick T13 | `listing_ends_at <= now` and (applications > 0 or extension used) | E-20 at minus 3 days |
| `live` | `live` (extended) | Tick T13 | `listing_ends_at <= now`, 0 applications, `extension_used = false` | `listing_ends_at += 30 days` (C-04), `extension_used = true`, E-21 |
| `live`, `paused`, `filled` | `closed` | Founder | | |

Not specified by the PRD: exits from `expired` and `closed`, `filled` back to `live` when a slot reopens, and the effect on open applications (OQ-38).

### 5.2 Application (owner table: `applications.status`)

States: `submitted`, `accepted`, `declined`, `withdrawn`, `auto_closed`.

| From | To | Actor | Guard and effects |
|---|---|---|---|
| `submitted` | `accepted` | Founder | Deal is created. Terms frozen. Response includes `terms_hash`; `deliverables` is `[]` because tracking links are created at creator confirmation (R17, ADR-018) |
| `submitted` | `declined` | Founder | |
| `submitted` | `withdrawn` | Creator | |
| `submitted` | `auto_closed` | Tick T1 | No founder action for 7 days (C-05). Founder `no_response_7d` reliability event |

Constraints: UQ `(offer_id, creator_id)`. A duplicate apply returns the existing application with HTTP 200.

### 5.3 Deal (owner table: `deals.status`)

States (13): `invited`, `awaiting_confirmation`, `expired_unconfirmed`, `active`, `measuring`, `awaiting_founder_review`, `statement_issued`, `paid_marked`, `completed`, `completed_unacknowledged`, `disputed`, `cancelled`, `lapsed`.

| From | To | Actor / trigger | Guard and effects |
|---|---|---|---|
| (application accepted) | `awaiting_confirmation` | Founder accepts | v1.2 (F-47, D-31). Slot taken. `confirm_by` is expected to be 72 h out (C-53). The schema default is now this state (R9) |
| `awaiting_confirmation` | `active` | Creator confirms | Within 72 h (C-53). `confirmed_at` set. `tracking_links` rows are created here (R17, ADR-018) |
| `awaiting_confirmation` | `expired_unconfirmed` | Timer | 72 h. Slot reopens. **No reliability event.** No tick step is listed for this (OQ-37) |
| (invited) | `active` | Creator accepts | Free rebooks only (D-07). **Approved text today.** ADR-038 proposes replacing it: see the proposed rows after this table |
| `active` | `measuring` | System | All deliverables terminal |
| `measuring` | `awaiting_founder_review` | Tick T8 | `settle_after` passed and creator-reported items would change the result |
| `measuring` | `statement_issued` | Tick T8 | `settle_after` passed and no creator-reported items. `terms_hash` must match (INV-13). Settlement v1 inserted. E-15 to both |
| `awaiting_founder_review` | `statement_issued` | Founder decision, or tick T9 | Decision or 3 days (C-10). On silence or exclusion `accept = false` |
| `statement_issued` | `paid_marked` | Founder | `payment_confirmations` row `founder_marked_paid` |
| `paid_marked` | `completed` | Creator acknowledges | Within 7 days (C-11). Receipt created |
| `paid_marked` | `disputed` | Creator disputes | Within 7 days. Both notified. Dispute count recorded. No mediation |
| `paid_marked` | `completed_unacknowledged` | Tick T11 | 7 days with no creator action. Does not count as a confirmed settlement |
| `active` | `cancelled` | Either party | Only before any post |
| `active` | `lapsed` | System | All deliverables lapsed or cancelled. Slot may reopen |
| `measuring` | `lapsed` | Tick T8 | No deliverable approved at `settle_after`. No statement (PRD §10.7.2). This overlaps the previous row (OQ-37) |

**Proposed (ADR-038, invite-first deals; not approved, PRD v1.5 draft pending).** Founder decision of 5 December 2026: a founder can send a creator an invitation instead of waiting for an application. The invite creates a deal in `invited`. If the founder approves, these rows replace the `(invited)` row above and the rows below are added. Reason codes go in `audit_log.after`; no column is added for them.

| From | To | Actor / trigger | Guard and effects |
|---|---|---|---|
| (founder sends invite) | `invited` | Founder | Offer `live`, a free slot, and pass allowance (ADR-035). Terms frozen (`terms_snapshot`, `terms_hash`). Slot taken. `creator_id` null. `deal_invites` row created |
| `invited` | `awaiting_confirmation` | Creator, signed in as the invited address, holding the token | Token valid and not consumed; offer not `paused`, `closed`, `expired`. Binds `creator_id`; creates the `creators` row if needed. Sets `confirm_by` (C-53). Consumes the token. This **changes** the `(invited)` to `active` row above for new invites |
| `invited` | `cancelled` | Creator declines (token holder, no sign-in) | No reliability event. Slot released |
| `invited` | `cancelled` | Founder revokes, or the offer is closed | Slot released. Token invalidated |
| `invited` | `expired_unconfirmed` | Tick | 7 days from the latest send, not consumed. Slot released. No reliability event (state reuse is OQ-66) |
| `awaiting_confirmation` | `active` | Creator confirms | Unchanged (R22). Tracking links created (R17) |

Offer side (proposal, related to OQ-38): `filled` to `live` by the system when a held slot is released and the offer is not expired or closed. A slot is held by `invited`, `awaiting_confirmation` and every later status that is not `cancelled` or `expired_unconfirmed`.

**R9: exits from `disputed`.** The founder ruled that `disputed` gets explicit exits to resolved states, each writing a signed receipt, using PRD state names (ADR-010). The original ruling named no destination, actor or guard. The founder then accepted the ADR-010 proposal as written (R26, ADR-027):

| From | To | Actor | Receipt |
|---|---|---|---|
| `disputed` | `completed` | Creator confirms it is settled | Written; counts as confirmed (INV-04) |
| `disputed` | `completed_unacknowledged` | Founder marks it resolved | Written; resolution in `payload`; does not count as confirmed |

Still open: windows, the dispute count after resolution, and a "resolved" value for `payment_confirmations.kind` (OQ-54, resolved for destinations and actors only).

Not specified by the PRD and not covered by R9: whether `completed_unacknowledged` can later become `completed`; a state for a declined or expired invite; cancel from `awaiting_confirmation`; what a statement revision does to `deals.status` (OQ-37, OQ-39).

Payment reminders: tick T10 sends E-17 at 7 days after the statement and logs `payment_overdue` at 14 days (C-12, C-13). These do not change `deals.status`.

### 5.4 Deliverable (owner table: `deliverables.status`)

States (10): `pending`, `draft_submitted`, `changes_requested`, `draft_approved`, `posted`, `fix_requested`, `approved`, `rejected`, `lapsed`, `cancelled`.

| From | To | Actor / trigger | Guard and effects |
|---|---|---|---|
| `pending` | `draft_submitted` | Creator | Only when `require_draft_link` |
| `draft_submitted` | `changes_requested` | Founder | |
| `changes_requested` | `draft_submitted` | Creator | Resubmit |
| `draft_submitted` | `draft_approved` | Founder | |
| `pending`, `draft_approved` | `posted` | Creator logs a post | https; platform host allowlist; `disclosure_attested` true when required. `first_posted_at` set. Window starts |
| `posted` | `approved` | Founder, or tick T5 | Founder approves, or 3 days of silence (C-31) |
| `posted` | `fix_requested` | Founder | Once only |
| `fix_requested` | `posted` | Creator resubmits | |
| `fix_requested` | `rejected` | Tick T6 | 3 days (C-32) |
| `pending`, `changes_requested` | `lapsed` | Tick T4 | Due + 3 days grace (C-08) and founder cancelled, or due + 7 days (C-09). Creator `missed_deadline` event |
| (any non-terminal) | `cancelled` | Deal cancelled | Not drawn in PRD §10.5.4. Implied by the deal `cancelled` and `lapsed` rules (OQ-37) |

Rule for founder-caused delay (PRD §10.5.4): if a draft sat unreviewed longer than the reminder window, the due date extends by the idle time (logged) and no creator reliability event is recorded. No tick step is listed for it (OQ-37).

Deadline extensions (F-45): a creator may request up to 7 days (C-54), once per deliverable. Founder silence for 48 h auto-grants up to 3 days (C-55), logged with no penalty. See `deadline_extensions.status` in §6.

### 5.5 Statement and payment (owner tables: `settlements`, `payment_confirmations`)

There is **no status column** on `settlements`. Statement state is derived from versions and confirmation rows.

```
settlement v1 issued
   -> founder marks paid -> creator acknowledges | disputes | silence (7 days)
   -> founder may "revise" with a reason -> next version supersedes the previous -> creator must acknowledge the latest   (R14: no limit; the PRD said ONCE)
   -> integrity correction after cleared flags -> next version                                                           (R14: no limit; the PRD said once)
```

| Record | Written by | Meaning |
|---|---|---|
| `settlements` row, `version = 1` | Tick T8 or T9 (system) | Issued by `computeSettlement(terms_snapshot, metrics, decision)` |
| `payment_confirmations.kind = founder_marked_paid` | Founder | Carries method, reference, `amount_cents`. A mismatch with `total_cents` shows a warning to the creator (IR-14) |
| `payment_confirmations.kind = creator_acknowledged` | Creator | Deal becomes `completed`; receipt created. Brasspin never claims to have moved money |
| `payment_confirmations.kind = creator_disputed` | Creator | `reason` in (`not_received`, `wrong_amount`, `other`) with a note of at most 300 characters. Deal becomes `disputed` |
| `payment_confirmations.kind = auto_unacknowledged` | Tick T11 | After 7 days of silence |
| `settlements` row, `version = n + 1` | Founder revision with `revision_reason`, or an integrity correction | R14: versions are sequential (`max + 1`, no gaps) and uncapped; a revision and a correction each add one. Earlier versions stay visible. **Proposal:** the current statement is the highest version, no new column, and the two causes differ only in `audit_log.action`. Other points are open (OQ-39) |

Invariants: INV-02 (total equals the sum of lines), INV-03 (total at most the cap), INV-04 (every `completed` deal has exactly one receipt), INV-09 (`inputs_hash` recomputes), INV-13 (terms hash matches at issue).

## 6. Status and enum columns without a specified state machine

The PRD gives allowed values. It gives no transition table. Nothing below is invented. Transitions mentioned are only those the PRD names elsewhere. Each is listed in OQ-44.

| Table.column | Allowed values | Transitions the PRD names |
|---|---|---|
| `users.status` | `active`, `suspended` | None |
| `social_accounts.verification` | `self_reported`, `code_verified`, `oauth_verified` | None (YouTube code check; OAuth flagged) |
| `offer_payments.status` | `created`, `paid`, `refunded`, `failed` | Webhook sets `paid`; a refund webhook pauses the offer; T14 reconciles |
| `notifications_outbox.status` | `queued`, `sent`, `failed`, `suppressed` | T15: up to 3 attempts, exponential backoff; bounces and complaints suppress |
| `integrity_flags.status` | `open`, `cleared`, `confirmed` | None |
| `reports.status` | `open` (default; no CHECK) | None |
| `stripe_connections.status` | `active`, `invalid`, `revoked` | T17 sets `invalid` on auth failure and raises IR-22; founder disconnect |
| `purchases.status` | `qualifying`, `verified`, `refunded`, `disputed`, `excluded` | `qualifying` until `hold_until`; IR-17 and IR-19 refund, chargeback and dispute handling |
| `bonus_unlocks.state` | `pending`, `qualifying`, `verified`, `disputed`, `payable`, `paid` | T18 inserts newly reached tiers; IR-19 can return a tier to `qualifying` |
| `deadline_extensions.status` | `requested`, `granted`, `declined`, `auto_granted` | Founder decision; C-55 auto-grant after 48 h |

## 7. Evidence class vocabulary (PRD §10.4.5, §9.3.2)

`metric_snapshots`, `conversion_events` and `purchases` each carry `evidence_class text` (nullable, no CHECK in the PRD). Values named by the PRD:

`platform_verified`, `server_verified`, `brasspin_recorded`, `instrumented_client_event`, `creator_reported`, `founder_reported`, `creator_confirmed`, `unverified`.

Commercial ladders (customers, revenue) count only verified or founder-signed data. Creator-reported data is never an input (D-17, IR-21).

## 8. Money columns (all integer cents, USD)

| Location | Column or key | Notes |
|---|---|---|
| `offer_payments` | `amount_cents` | Listing price, 3900 by C-02 |
| `conversion_events` | `value_cents` | Net of tax; nullable |
| `settlements` | `base_cents`, `bonus_cents`, `total_cents`, `excluded_would_add_cents` | |
| `settlements.lines` (jsonb) | each line's `cents` | |
| `payment_confirmations` | `amount_cents` | Amount the founder reports |
| `purchases` | `amount_cents`, `refunded_cents` | Both CHECK >= 0 |
| `bonus_unlocks` | `amount_cents` | |
| `offers.terms` (jsonb) | `baseCents`, `totalCapCents`, bonus `capCents`, tier `amountCents`, `perConversionCents` | Validated by Zod and `validateTerms` |
| `deals.terms_snapshot` (jsonb) | same keys as `offers.terms` | Frozen |
| `receipts.payload` (jsonb) | totals and lines | Visible publicly only if `show_spend` |

Config constants in cents (PRD §10.3): `LISTING_PRICE_CENTS` 3900, `MIN_BASE_CENTS` 2500, `MAX_TOTAL_CAP_CENTS` 1000000, `SPLIT_NUDGE_MIN_CENTS` 25000, `FEATURED_BOOST_PRICE_CENTS` 9900.

Of the 10 money columns, only the two in `purchases` have a non-negative CHECK in the PRD (OQ-40).

## 9. Append-only and immutability (PRD §10.1, §10.4.2 footer)

Revoke `UPDATE` and `DELETE` from the application database role on:

- `audit_log`
- `settlements`
- `payment_confirmations`
- `receipts`, except `is_public`, `show_spend`, `allow_search_engines`, `voided_at`
- `click_events`
- `conversion_events`

**R15: how it is enforced (ADR-016).** The application connects as a runtime role that is not the owner, not a superuser and has no `BYPASSRLS`. A separate owner role runs migrations. On the six tables above the runtime role has `SELECT` and `INSERT` only; `UPDATE`, `DELETE` and `TRUNCATE` are revoked. `receipts` gets a column-level `UPDATE` grant on `is_public`, `allow_search_engines`, `show_spend` and `voided_at`. Grants are explicit per table. This is a design proposal inside the ruling. It stops the application role from rewriting these tables; it does not stop someone holding the owner credentials. Retention purges and account deletion need a third path (OQ-42).

Other immutability rules:

- `deals.terms_snapshot` and `terms_hash` are frozen at acceptance. A statement issues only if the hash of `terms_snapshot` equals `terms_hash` (INV-13).
- Accepted historical terms are never changed (`AGENTS.md` §19).

Retention (PRD §10.4.3, unconfirmed with counsel, O-8): offers, applications and deals until account deletion plus 24 months for settlement-linked records; clicks, conversions and snapshots 24 months; settlements, confirmations, receipts and audit 7 years; raw IPs never stored.

## 10. Tenant isolation and access (PRD §10.10)

- Every route calls `can(user, action, resource)`. Postgres RLS on tenant-owned tables is defence in depth, using `SET LOCAL app.user_id = '<uuid>'` per request transaction.
- The PRD names RLS rules for `stripe_connections`, `purchases`, `bonus_unlocks` (follow `deals` visibility) and `deal_feedback` (author only until aggregated). `key_ciphertext` is never selectable by the application role.
- A full policy set (select, insert, update, delete) for every tenant-owned table is **not specified** in the PRD. `AGENTS.md` §7 requires one per table and a cross-tenant test (OQ-49).

## 11. Writers by tick step (PRD §10.11)

| Step | Table writes |
|---|---|
| T1 | `applications`, `reliability_events` |
| T2, T3, T4 | `deliverables`, `reliability_events`, `deals`, `notifications_outbox` |
| T5, T6 | `deliverables` |
| T7 | `metric_snapshots`, `notifications_outbox` |
| T8, T9 | `deals`, `settlements`, `audit_log`, `notifications_outbox` |
| T10, T11 | `reliability_events`, `deals`, `payment_confirmations`, `notifications_outbox` |
| T12 | `notifications_outbox` |
| T13 | `offers`, `notifications_outbox` |
| T14 | `offers`, `offer_payments` |
| T15 | `notifications_outbox` |
| T16 | none (raises operator alerts) |
| T17 | `purchases`, `stripe_connections` |
| T18 | `bonus_unlocks`, `notifications_outbox` |
| T19 | none (warn only), `integrity_flags`. **Off at launch (R27, ADR-028)** |
| T20 | `claim_tokens`, `offers` (delete unclaimed seeded drafts), `startups` (`median_reply_hours`) |

Every tick step selects due rows, locks them with `FOR UPDATE SKIP LOCKED`, and is safe to re-run. Tick steps the PRD does not list but its constants imply (terms-confirmation expiry, extension auto-grant, founder reminders, draft reminder) are in OQ-37.

## 12. Changes ordered by founder rulings (3 December 2026)

None of these is written as a migration yet. Migrations are append-only: each is a new file in `drizzle/`, never an edit of an applied one. Existing rows are expected to satisfy every new constraint (unverified; no deployed database was inspected).

| Ruling | Data-model effect | Where | New migration needed |
|---|---|---|---|
| R3 (PRD change) | Eleven `offers` columns nullable while `draft`; CHECK `offers_published_complete_check` | §4.6 | Yes: drop NOT NULL on eleven columns, add the CHECK |
| R4 | `offers.product_url` is never fetched; format-only | §4.6 | No |
| R6 (PRD change) | Base is at least `MIN_BASE_CENTS` for every offer; enforced in `validateTerms`, not the schema | §4.6 | No |
| R9 | `deals.status` default becomes `awaiting_confirmation`; `disputed` gains exits (proposal) | §4.9, §5.3 | Yes: set the default |
| R9 | Resolution receipts; possible new `payment_confirmations.kind` value (open) | §4.19, OQ-54 | Only if the founder adds a kind |
| R10 (PRD change) | Tier amounts non-decreasing; enforced in `validateTerms` | §4.6 | No |
| R14 (PRD change) | Sequential, uncapped `settlements.version`; no new column proposed | §4.17, §5.5 | No |
| R15 | New table `rate_limit_counters` (shape proposed) | §4.33 | Yes |
| R15 | Owner and runtime roles; `SELECT`/`INSERT` only on six tables; column grants on `receipts` | §9 | Yes: roles and grants |
| R15 | Idempotency-Key store: **not added**; recommendation only | OQ-43 | Not until the founder confirms |

Not affecting the data model: R1, R2, R5, R7, R8, R11, R12, R13, R16 (ADR-017 notes that `users.status` suspension needs named transition functions, with no schema change).

Table count: the PRD defines 32. This document describes 36: the 32, plus `rate_limit_counters` (proposal, not on main) and the three Auth.js adapter tables (on main, migration 0002, not in the PRD; OQ-48). The schema on main has 35 tables.

### 12.1 Rulings R17 to R31 (4 December 2026)

| Ruling | Data-model effect | Where | New migration needed |
|---|---|---|---|
| R17 (PRD change) | `tracking_links` rows are created at creator confirmation, not at accept | §4.12, §5.2, §5.3 | No |
| R18 | `terms_hash` is SHA-256 of canonical JSON, one shared module. No column added; a `canon_version` is only a recommendation (OQ-62) | §4.9 | No |
| R19 | Settlement engine rejects negative, fractional and NaN metrics; no schema effect (OQ-63 for other values) | §8 | No |
| R22 (PRD change) | Only the creator confirms, within 72 h; no founder confirmation column or state | §5.3 | No |
| R25 (PRD change) | CSRF handled in the request path; no schema effect | none | No |
| R26 | `disputed` exits confirmed as `completed` (creator) and `completed_unacknowledged` (founder) | §5.3 | Only if a "resolved" `kind` is added (OQ-54) |
| R27 | Tick T19 off at launch | §11 | No |
| R29 | No founder revision after acknowledgement; a platform integrity correction path is undefined (OQ-59) | §4.17, §5.5 | No |
| R30 | The stricter `validateTerms` is live before any offer is published | §4.6 | No |

Not affecting the data model: R20, R21, R23, R24, R28, R31.

## 13. Differences between this document and the schema on main (4 December 2026)

**Compared:** `drizzle/meta/0002_snapshot.json` (35 tables) against sections 4.1 to 4.33 of this file, by script. For every table in both: the set of columns, column types, nullability, defaults, foreign keys, unique constraints and unique or partial indexes, the literal values in each CHECK (every enum value), and the numeric bounds in each CHECK. `drizzle-kit generate` reported "No schema changes", so `src/db/schema/*.ts` and the 0002 snapshot agree.

**Not compared:** foreign-key `ON DELETE` actions, non-unique indexes without a `where`, column order, the exact CHECK expressions beyond their literals and numbers, comments, and anything that needs a database. Nothing was run against Postgres.

**Matches.** The 32 tables the PRD defines match this file apart from the differences below. Notation-only differences were ignored (`gen_random_uuid()` defaults on `id` columns, `::jsonb` casts on defaults, `int` versus `integer`).

| # | Difference | On main | In this document | Caused by | Action |
|---|---|---|---|---|---|
| 1 | Table `accounts` | exists (migration 0002) | not in sections 4.1 to 4.33 | Auth.js adapter (OQ-48) | Added as §4.34 |
| 2 | Table `sessions` | exists (migration 0002) | not in sections 4.1 to 4.33 | Auth.js adapter | Added as §4.35 |
| 3 | Table `verification_tokens` | exists (migration 0002) | not in sections 4.1 to 4.33 | Auth.js adapter | Added as §4.36 |
| 4 | Table `rate_limit_counters` | does not exist | §4.33 (proposal) | R15, ADR-016 | New migration (Backend confirms the shape) |
| 5 | `offers`: `title`, `product_url`, `objective`, `deliverable_type`, `audience_problem`, `must_show`, `no_go`, `platforms`, `usage_rights`, `terms`, `slots_total` | all eleven NOT NULL | nullable while `draft` | R3, ADR-004 | New migration: drop NOT NULL on the eleven |
| 6 | `offers_published_complete_check` | absent | present | R3, ADR-004 | Same migration |
| 7 | `deals.status` default | `'active'` | `'awaiting_confirmation'` | R9, ADR-010 | New migration: set the default |
| 8 | Database roles (owner, runtime) and grants (`SELECT`/`INSERT` only on six tables, column grants on `receipts`) | none in 0000 to 0002 | §9 | R15, ADR-016 | New migration; today no role or grant stops the connecting role from changing the append-only tables |
| 9 | Row-level security | not enabled on any table; no policies | §10 describes it as defence in depth | PRD §10.10, OQ-49 | Not specified; OQ-49 |
| 10 | `disputed` exits | no migration needed; transitions are application code | §5.3 | R9, R26 | Backend and QA, per OQ-54 |

**Encoding.** This file had 43 occurrences of `Â§` (double-encoded `§`). They are corrected in this update; no other text was changed by that fix.

**Items that look different but are not.** `users.email_verified_at` (this file) versus the `emailVerified` column the Auth.js adapter expects: the snapshot has the PRD name, so the mapping lives in code (not verified here; OQ-48). `offers.proof_links` and `offers.rights_detail` are in both.

## 14. Proposed changes, not approved (ADR-038, 5 December 2026)

Nothing in this section is in the PRD or in the schema on main. It follows the founder decision of 5 December 2026 that invite-first deals are a front door. Section 5.3 holds the proposed state rows.

**`deals.creator_id`** becomes nullable with `check (status = 'invited' or creator_id is not null)` (ADR-004 pattern).

**`deal_invites`** (proposed): `id` uuid PK; `deal_id` uuid NN UQ FK `deals(id)`; `token_hash` text NN UQ (SHA-256 of a 32-byte random token); `invitee_email` citext null (personal data, cleared when the deal leaves `invited`); `invitee_email_hash` text NN; `expires_at` timestamptz NN; `send_count` smallint NN default 1; `last_sent_at` timestamptz NN; `consumed_at` timestamptz null; `created_at` timestamptz NN default `now()`. Not append-only.

**`invite_suppressions`** (proposed): `email_hash` text PK; `created_at` timestamptz NN default `now()`.

Constants (proposed, founder approval): `INVITE_TTL_DAYS` 7, `INVITE_MAX_SENDS`, `INVITE_RESEND_COOLDOWN_MINUTES`, `INVITES_PER_FOUNDER_PER_DAY`, `INVITES_PER_ADDRESS_PER_DAY`.