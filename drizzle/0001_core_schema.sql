CREATE TABLE "creators" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"handle" text NOT NULL,
	"display_name" text NOT NULL,
	"bio" text,
	"niches" text[] DEFAULT '{}' NOT NULL,
	"languages" text[] DEFAULT '{}' NOT NULL,
	"country" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"formats" text[] DEFAULT '{}' NOT NULL,
	"audience_countries" text[] DEFAULT '{}' NOT NULL,
	"active_deals_band" text,
	CONSTRAINT "creators_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "creators_handle_unique" UNIQUE("handle"),
	CONSTRAINT "creators_handle_check" CHECK ("creators"."handle" ~ '^[a-z0-9-]{3,30}$'),
	CONSTRAINT "creators_bio_length_check" CHECK (char_length("creators"."bio") <= 280),
	CONSTRAINT "creators_audience_countries_check" CHECK (cardinality("creators"."audience_countries") <= 3),
	CONSTRAINT "creators_active_deals_band_check" CHECK ("creators"."active_deals_band" in ('0-2', '3-5', '6+'))
);
--> statement-breakpoint
CREATE TABLE "pixel_sites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"startup_id" uuid NOT NULL,
	"site_id" text NOT NULL,
	"domains" text[] NOT NULL,
	"secret_enc" "bytea" NOT NULL,
	"verified_at" timestamp with time zone,
	"last_event_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pixel_sites_startup_id_unique" UNIQUE("startup_id"),
	CONSTRAINT "pixel_sites_site_id_unique" UNIQUE("site_id"),
	CONSTRAINT "pixel_sites_domains_check" CHECK (cardinality("pixel_sites"."domains") between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "social_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creator_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"handle" text NOT NULL,
	"platform_user_id" text,
	"verification" text DEFAULT 'self_reported' NOT NULL,
	"verify_code" text,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"median_views_last10" integer,
	"median_views_source" text,
	CONSTRAINT "social_accounts_platform_handle_unique" UNIQUE("platform","handle"),
	CONSTRAINT "social_accounts_platform_check" CHECK ("social_accounts"."platform" in ('youtube', 'tiktok', 'instagram', 'x')),
	CONSTRAINT "social_accounts_verification_check" CHECK ("social_accounts"."verification" in ('self_reported', 'code_verified', 'oauth_verified')),
	CONSTRAINT "social_accounts_median_source_check" CHECK ("social_accounts"."median_views_source" in ('youtube_api', 'creator_reported'))
);
--> statement-breakpoint
CREATE TABLE "startups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"website_url" text NOT NULL,
	"pitch" text,
	"logo_key" text,
	"country" text,
	"founding_partner_number" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"median_reply_hours" numeric(6, 1),
	CONSTRAINT "startups_slug_unique" UNIQUE("slug"),
	CONSTRAINT "startups_founding_partner_number_unique" UNIQUE("founding_partner_number"),
	CONSTRAINT "startups_name_length_check" CHECK (char_length("startups"."name") between 2 and 80),
	CONSTRAINT "startups_pitch_length_check" CHECK (char_length("startups"."pitch") <= 120)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" "citext" NOT NULL,
	"email_verified_at" timestamp with time zone,
	"name" text,
	"is_founder" boolean DEFAULT false NOT NULL,
	"is_creator" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"adult_attested_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_status_check" CHECK ("users"."status" in ('active', 'suspended'))
);
--> statement-breakpoint
CREATE TABLE "offer_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"polar_checkout_id" text,
	"polar_order_id" text,
	"amount_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"status" text NOT NULL,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offer_payments_polar_checkout_id_unique" UNIQUE("polar_checkout_id"),
	CONSTRAINT "offer_payments_polar_order_id_unique" UNIQUE("polar_order_id"),
	CONSTRAINT "offer_payments_status_check" CHECK ("offer_payments"."status" in ('created', 'paid', 'refunded', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"startup_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"title" text NOT NULL,
	"product_url" text NOT NULL,
	"objective" text NOT NULL,
	"deliverable_type" text NOT NULL,
	"audience_problem" text NOT NULL,
	"must_show" text NOT NULL,
	"no_go" text NOT NULL,
	"angle_cards" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"content_formats" text[] DEFAULT '{}' NOT NULL,
	"target_regions" text[] DEFAULT '{}' NOT NULL,
	"target_languages" text[] DEFAULT '{}' NOT NULL,
	"platforms" text[] NOT NULL,
	"min_followers" integer,
	"follower_min_is_required" boolean DEFAULT false NOT NULL,
	"beginner_friendly" boolean DEFAULT false NOT NULL,
	"usage_rights" jsonb NOT NULL,
	"terms" jsonb NOT NULL,
	"measurement_days" smallint DEFAULT 14 NOT NULL,
	"attribution_days" smallint DEFAULT 14 NOT NULL,
	"slots_total" smallint NOT NULL,
	"slots_filled" smallint DEFAULT 0 NOT NULL,
	"require_draft_link" boolean DEFAULT false NOT NULL,
	"disclosure_required" boolean DEFAULT true NOT NULL,
	"link_mode" text DEFAULT 'wrapper' NOT NULL,
	"coupon_code" text,
	"is_founding_listing" boolean DEFAULT false NOT NULL,
	"listing_starts_at" timestamp with time zone,
	"listing_ends_at" timestamp with time zone,
	"extension_used" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"wrapper_headline" text,
	"wrapper_subheadline" text,
	"demo_video_url" text,
	"cta_label" text DEFAULT 'Try it' NOT NULL,
	"suggested_cta" text,
	"product_in_first_15s" boolean DEFAULT false NOT NULL,
	"experiment_mode" boolean DEFAULT false NOT NULL,
	"payout_schedule" text DEFAULT 'on_completion' NOT NULL,
	"payout_batch_size" smallint,
	"equity_discussion" boolean DEFAULT false NOT NULL,
	"proof_links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"uses_promo_codes" boolean DEFAULT false NOT NULL,
	"coupon_text" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"featured_until" timestamp with time zone,
	"commercial_source" text,
	"product_state" text,
	"known_limitations" text,
	"account_type" text DEFAULT 'creator_own' NOT NULL,
	"payment_due_days" smallint DEFAULT 14 NOT NULL,
	"rights_detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"fit_answers" jsonb,
	"publish_authority_ack_at" timestamp with time zone,
	CONSTRAINT "offers_slug_unique" UNIQUE("slug"),
	CONSTRAINT "offers_status_check" CHECK ("offers"."status" in ('draft', 'pending_payment', 'live', 'paused', 'filled', 'expired', 'closed')),
	CONSTRAINT "offers_title_length_check" CHECK (char_length("offers"."title") between 5 and 100),
	CONSTRAINT "offers_objective_check" CHECK ("offers"."objective" in ('signups', 'trials', 'purchases', 'ugc_assets', 'traffic')),
	CONSTRAINT "offers_deliverable_type_check" CHECK ("offers"."deliverable_type" in ('ugc_production', 'sponsored_distribution', 'affiliate', 'hybrid')),
	CONSTRAINT "offers_audience_problem_length_check" CHECK (char_length("offers"."audience_problem") <= 600),
	CONSTRAINT "offers_must_show_length_check" CHECK (char_length("offers"."must_show") <= 400),
	CONSTRAINT "offers_no_go_length_check" CHECK (char_length("offers"."no_go") <= 400),
	CONSTRAINT "offers_angle_cards_check" CHECK (jsonb_array_length("offers"."angle_cards") <= 3),
	CONSTRAINT "offers_platforms_check" CHECK (cardinality("offers"."platforms") >= 1),
	CONSTRAINT "offers_measurement_days_check" CHECK ("offers"."measurement_days" in (7, 14, 30)),
	CONSTRAINT "offers_attribution_days_check" CHECK ("offers"."attribution_days" in (7, 14, 30)),
	CONSTRAINT "offers_slots_total_check" CHECK ("offers"."slots_total" between 1 and 10),
	CONSTRAINT "offers_slots_filled_check" CHECK ("offers"."slots_filled" between 0 and 10),
	CONSTRAINT "offers_slots_filled_le_total_check" CHECK ("offers"."slots_filled" <= "offers"."slots_total"),
	CONSTRAINT "offers_disclosure_required_check" CHECK ("offers"."disclosure_required"),
	CONSTRAINT "offers_link_mode_check" CHECK ("offers"."link_mode" in ('wrapper', 'direct')),
	CONSTRAINT "offers_wrapper_headline_length_check" CHECK (char_length("offers"."wrapper_headline") <= 120),
	CONSTRAINT "offers_wrapper_subheadline_length_check" CHECK (char_length("offers"."wrapper_subheadline") <= 120),
	CONSTRAINT "offers_cta_label_length_check" CHECK (char_length("offers"."cta_label") <= 24),
	CONSTRAINT "offers_suggested_cta_length_check" CHECK (char_length("offers"."suggested_cta") <= 160),
	CONSTRAINT "offers_payout_schedule_check" CHECK ("offers"."payout_schedule" in ('on_completion', 'batch')),
	CONSTRAINT "offers_payout_batch_size_check" CHECK ("offers"."payout_batch_size" between 2 and 10),
	CONSTRAINT "offers_proof_links_check" CHECK (jsonb_array_length("offers"."proof_links") <= 8),
	CONSTRAINT "offers_coupon_text_length_check" CHECK (char_length("offers"."coupon_text") <= 80),
	CONSTRAINT "offers_commercial_source_check" CHECK ("offers"."commercial_source" in ('stripe', 'server')),
	CONSTRAINT "offers_product_state_check" CHECK ("offers"."product_state" in ('live', 'beta', 'waitlist', 'limited')),
	CONSTRAINT "offers_known_limitations_length_check" CHECK (char_length("offers"."known_limitations") <= 400),
	CONSTRAINT "offers_account_type_check" CHECK ("offers"."account_type" in ('creator_own', 'dedicated', 'series')),
	CONSTRAINT "offers_payment_due_days_check" CHECK ("offers"."payment_due_days" in (7, 14, 30))
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"creator_id" uuid NOT NULL,
	"pitch" text NOT NULL,
	"uses_product" text NOT NULL,
	"uses_note" text,
	"work_links" text[] DEFAULT '{}' NOT NULL,
	"platform" text NOT NULL,
	"social_account_id" uuid,
	"active_deals_self_reported" text,
	"status" text DEFAULT 'submitted' NOT NULL,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"comprehension_note" text,
	CONSTRAINT "applications_offer_creator_unique" UNIQUE("offer_id","creator_id"),
	CONSTRAINT "applications_pitch_length_check" CHECK (char_length("applications"."pitch") <= 500),
	CONSTRAINT "applications_uses_product_check" CHECK ("applications"."uses_product" in ('yes', 'no', 'tried')),
	CONSTRAINT "applications_uses_note_length_check" CHECK (char_length("applications"."uses_note") <= 200),
	CONSTRAINT "applications_active_deals_check" CHECK ("applications"."active_deals_self_reported" in ('0-2', '3-5', '6+')),
	CONSTRAINT "applications_status_check" CHECK ("applications"."status" in ('submitted', 'accepted', 'declined', 'withdrawn', 'auto_closed')),
	CONSTRAINT "applications_comprehension_note_length_check" CHECK (char_length("applications"."comprehension_note") <= 200)
);
--> statement-breakpoint
CREATE TABLE "deadline_extensions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deliverable_id" uuid NOT NULL,
	"requested_days" smallint NOT NULL,
	"status" text NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "deadline_extensions_deliverable_id_unique" UNIQUE("deliverable_id"),
	CONSTRAINT "deadline_extensions_days_check" CHECK ("deadline_extensions"."requested_days" between 1 and 7),
	CONSTRAINT "deadline_extensions_status_check" CHECK ("deadline_extensions"."status" in ('requested', 'granted', 'declined', 'auto_granted'))
);
--> statement-breakpoint
CREATE TABLE "deal_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"from_role" text NOT NULL,
	"chip_1" boolean,
	"chip_2" boolean,
	"chip_3" boolean,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deal_feedback_deal_role_unique" UNIQUE("deal_id","from_role"),
	CONSTRAINT "deal_feedback_from_role_check" CHECK ("deal_feedback"."from_role" in ('founder', 'creator'))
);
--> statement-breakpoint
CREATE TABLE "deals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"application_id" uuid,
	"rebooked_from_deal_id" uuid,
	"startup_id" uuid NOT NULL,
	"creator_id" uuid NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"terms_snapshot" jsonb NOT NULL,
	"terms_hash" text NOT NULL,
	"founder_decision_accept_reported" boolean,
	"measurement_days" smallint NOT NULL,
	"attribution_days" smallint NOT NULL,
	"settle_after" timestamp with time zone,
	"review_deadline" timestamp with time zone,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"angle_index" smallint,
	"promo_code" text,
	"hook_line" text,
	"link_mode" text DEFAULT 'wrapper' NOT NULL,
	"founder_note" text,
	"kit_version" integer DEFAULT 1 NOT NULL,
	"confirm_by" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "deals_application_id_unique" UNIQUE("application_id"),
	CONSTRAINT "deals_status_check" CHECK ("deals"."status" in ('invited', 'awaiting_confirmation', 'expired_unconfirmed', 'active', 'measuring', 'awaiting_founder_review', 'statement_issued', 'paid_marked', 'completed', 'completed_unacknowledged', 'disputed', 'cancelled', 'lapsed')),
	CONSTRAINT "deals_hook_line_length_check" CHECK (char_length("deals"."hook_line") <= 90),
	CONSTRAINT "deals_link_mode_check" CHECK ("deals"."link_mode" in ('wrapper', 'direct')),
	CONSTRAINT "deals_founder_note_length_check" CHECK (char_length("deals"."founder_note") <= 500)
);
--> statement-breakpoint
CREATE TABLE "deliverable_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deliverable_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"url" text NOT NULL,
	"platform_post_id" text,
	"owner_verified" boolean DEFAULT false NOT NULL,
	"posted_at" timestamp with time zone NOT NULL,
	"disclosure_attested" boolean NOT NULL,
	CONSTRAINT "deliverable_posts_deliverable_url_unique" UNIQUE("deliverable_id","url"),
	CONSTRAINT "deliverable_posts_platform_check" CHECK ("deliverable_posts"."platform" in ('youtube', 'tiktok', 'instagram', 'x', 'other'))
);
--> statement-breakpoint
CREATE TABLE "deliverables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"seq" smallint NOT NULL,
	"title" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"draft_url" text,
	"first_posted_at" timestamp with time zone,
	"approved_at" timestamp with time zone,
	"fix_requested_at" timestamp with time zone,
	"overdue_flagged_at" timestamp with time zone,
	CONSTRAINT "deliverables_deal_seq_unique" UNIQUE("deal_id","seq"),
	CONSTRAINT "deliverables_status_check" CHECK ("deliverables"."status" in ('pending', 'draft_submitted', 'changes_requested', 'draft_approved', 'posted', 'fix_requested', 'approved', 'rejected', 'lapsed', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "click_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"link_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_hash" text NOT NULL,
	"ua_class" text NOT NULL,
	"is_unique" boolean NOT NULL,
	"excluded_reason" text,
	"kind" text DEFAULT 'outbound_click' NOT NULL,
	"click_token" text,
	CONSTRAINT "click_events_click_token_unique" UNIQUE("click_token"),
	CONSTRAINT "click_events_ua_class_check" CHECK ("click_events"."ua_class" in ('browser', 'bot', 'preview', 'unknown')),
	CONSTRAINT "click_events_kind_check" CHECK ("click_events"."kind" in ('view', 'video_play', 'coupon_copied', 'outbound_click', 'direct_click'))
);
--> statement-breakpoint
CREATE TABLE "conversion_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"startup_id" uuid NOT NULL,
	"link_id" uuid,
	"event_id" text NOT NULL,
	"event_type" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"source" text NOT NULL,
	"user_ref" text,
	"email_sha256" text,
	"value_cents" integer,
	"excluded_reason" text,
	"click_token" text,
	"evidence_class" text,
	CONSTRAINT "conversion_events_site_event_unique" UNIQUE("site_id","event_id"),
	CONSTRAINT "conversion_events_type_check" CHECK ("conversion_events"."event_type" in ('signup', 'trial', 'purchase', 'verify', 'ping')),
	CONSTRAINT "conversion_events_source_check" CHECK ("conversion_events"."source" in ('pixel', 'server'))
);
--> statement-breakpoint
CREATE TABLE "evidence_uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deliverable_id" uuid NOT NULL,
	"uploader_user_id" uuid NOT NULL,
	"file_key" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evidence_uploads_bytes_check" CHECK ("evidence_uploads"."bytes" <= 5242880)
);
--> statement-breakpoint
CREATE TABLE "metric_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"taken_at" timestamp with time zone DEFAULT now() NOT NULL,
	"views" bigint NOT NULL,
	"source" text NOT NULL,
	"verification" text NOT NULL,
	"raw" jsonb,
	"evidence_class" text,
	CONSTRAINT "metric_snapshots_views_check" CHECK ("metric_snapshots"."views" >= 0),
	CONSTRAINT "metric_snapshots_source_check" CHECK ("metric_snapshots"."source" in ('api', 'creator_reported')),
	CONSTRAINT "metric_snapshots_verification_check" CHECK ("metric_snapshots"."verification" in ('verified', 'creator_reported'))
);
--> statement-breakpoint
CREATE TABLE "tracking_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deliverable_id" uuid NOT NULL,
	"code" text NOT NULL,
	"destination_url" text NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tracking_links_deliverable_id_unique" UNIQUE("deliverable_id"),
	CONSTRAINT "tracking_links_code_unique" UNIQUE("code"),
	CONSTRAINT "tracking_links_code_check" CHECK ("tracking_links"."code" ~ '^[a-z0-9][a-z0-9-]{2,39}$')
);
--> statement-breakpoint
CREATE TABLE "bonus_unlocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"ladder" text NOT NULL,
	"tier_index" smallint NOT NULL,
	"amount_cents" integer NOT NULL,
	"state" text NOT NULL,
	"first_reached_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notified_at" timestamp with time zone,
	CONSTRAINT "bonus_unlocks_deal_ladder_tier_unique" UNIQUE("deal_id","ladder","tier_index"),
	CONSTRAINT "bonus_unlocks_ladder_check" CHECK ("bonus_unlocks"."ladder" in ('views', 'customers', 'revenue')),
	CONSTRAINT "bonus_unlocks_state_check" CHECK ("bonus_unlocks"."state" in ('pending', 'qualifying', 'verified', 'disputed', 'payable', 'paid'))
);
--> statement-breakpoint
CREATE TABLE "payment_confirmations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"settlement_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"actor_user_id" uuid,
	"method" text,
	"reference" text,
	"amount_cents" integer,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_confirmations_kind_check" CHECK ("payment_confirmations"."kind" in ('founder_marked_paid', 'creator_acknowledged', 'creator_disputed', 'auto_unacknowledged'))
);
--> statement-breakpoint
CREATE TABLE "purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"startup_id" uuid NOT NULL,
	"source" text NOT NULL,
	"external_id" text NOT NULL,
	"customer_ref" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'usd' NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"hold_until" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'qualifying' NOT NULL,
	"excluded_reason" text,
	"evidence_class" text,
	CONSTRAINT "purchases_startup_source_external_unique" UNIQUE("startup_id","source","external_id"),
	CONSTRAINT "purchases_source_check" CHECK ("purchases"."source" in ('stripe', 'server')),
	CONSTRAINT "purchases_amount_check" CHECK ("purchases"."amount_cents" >= 0),
	CONSTRAINT "purchases_refunded_check" CHECK ("purchases"."refunded_cents" >= 0),
	CONSTRAINT "purchases_currency_check" CHECK ("purchases"."currency" = 'usd'),
	CONSTRAINT "purchases_status_check" CHECK ("purchases"."status" in ('qualifying', 'verified', 'refunded', 'disputed', 'excluded'))
);
--> statement-breakpoint
CREATE TABLE "receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"settlement_id" uuid NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"allow_search_engines" boolean DEFAULT false NOT NULL,
	"show_spend" boolean DEFAULT false NOT NULL,
	"payload" jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"voided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receipts_deal_id_unique" UNIQUE("deal_id")
);
--> statement-breakpoint
CREATE TABLE "settlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"version" smallint NOT NULL,
	"terms_hash" text NOT NULL,
	"inputs" jsonb NOT NULL,
	"inputs_hash" text NOT NULL,
	"lines" jsonb NOT NULL,
	"base_cents" integer NOT NULL,
	"bonus_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"excluded_would_add_cents" integer DEFAULT 0 NOT NULL,
	"revision_reason" text,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "settlements_deal_version_unique" UNIQUE("deal_id","version")
);
--> statement-breakpoint
CREATE TABLE "stripe_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"startup_id" uuid NOT NULL,
	"key_ciphertext" "bytea" NOT NULL,
	"key_last4" text NOT NULL,
	"status" text NOT NULL,
	"verified_at" timestamp with time zone,
	"last_sync_at" timestamp with time zone,
	"last_error" text,
	"show_verified_revenue" boolean DEFAULT false NOT NULL,
	"revenue_display" text DEFAULT 'band' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stripe_connections_startup_id_unique" UNIQUE("startup_id"),
	CONSTRAINT "stripe_connections_status_check" CHECK ("stripe_connections"."status" in ('active', 'invalid', 'revoked')),
	CONSTRAINT "stripe_connections_revenue_display_check" CHECK ("stripe_connections"."revenue_display" in ('band', 'exact'))
);
--> statement-breakpoint
CREATE TABLE "alert_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" "citext" NOT NULL,
	"niches" text[] DEFAULT '{}' NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	"unsubscribed_at" timestamp with time zone,
	"token" text NOT NULL,
	CONSTRAINT "alert_subscriptions_email_unique" UNIQUE("email"),
	CONSTRAINT "alert_subscriptions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_user_id" uuid,
	"actor_kind" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid,
	"before" jsonb,
	"after" jsonb,
	"request_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_log_actor_kind_check" CHECK ("audit_log"."actor_kind" in ('user', 'system', 'operator'))
);
--> statement-breakpoint
CREATE TABLE "claim_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"target_email_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"claimed_by" uuid,
	"claimed_at" timestamp with time zone,
	"suppressed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "claim_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "integrity_flags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rule_code" text NOT NULL,
	"severity" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integrity_flags_severity_check" CHECK ("integrity_flags"."severity" in ('low', 'medium', 'high')),
	CONSTRAINT "integrity_flags_status_check" CHECK ("integrity_flags"."status" in ('open', 'cleared', 'confirmed'))
);
--> statement-breakpoint
CREATE TABLE "notifications_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotency_key" text NOT NULL,
	"to_email" "citext" NOT NULL,
	"template" text NOT NULL,
	"payload" jsonb NOT NULL,
	"send_after" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"sent_at" timestamp with time zone,
	"provider_message_id" text,
	CONSTRAINT "notifications_outbox_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "notifications_outbox_status_check" CHECK ("notifications_outbox"."status" in ('queued', 'sent', 'failed', 'suppressed'))
);
--> statement-breakpoint
CREATE TABLE "reliability_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"deal_id" uuid,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reliability_events_subject_type_check" CHECK ("reliability_events"."subject_type" in ('creator', 'founder')),
	CONSTRAINT "reliability_events_kind_check" CHECK ("reliability_events"."kind" in ('missed_deadline', 'cancelled_after_accept', 'no_response_7d', 'payment_overdue', 'dispute_raised', 'completed_on_time', 'completed_late'))
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_user_id" uuid,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_reason_length_check" CHECK (char_length("reports"."reason") <= 500)
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"event_id" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"payload" jsonb NOT NULL,
	CONSTRAINT "webhook_events_provider_event_unique" UNIQUE("provider","event_id")
);
--> statement-breakpoint
ALTER TABLE "creators" ADD CONSTRAINT "creators_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pixel_sites" ADD CONSTRAINT "pixel_sites_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_accounts" ADD CONSTRAINT "social_accounts_creator_id_creators_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creators"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "startups" ADD CONSTRAINT "startups_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_payments" ADD CONSTRAINT "offer_payments_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_creator_id_creators_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creators"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_social_account_id_social_accounts_id_fk" FOREIGN KEY ("social_account_id") REFERENCES "public"."social_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deadline_extensions" ADD CONSTRAINT "deadline_extensions_deliverable_id_deliverables_id_fk" FOREIGN KEY ("deliverable_id") REFERENCES "public"."deliverables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deal_feedback" ADD CONSTRAINT "deal_feedback_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_rebooked_from_deal_id_deals_id_fk" FOREIGN KEY ("rebooked_from_deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_creator_id_creators_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creators"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliverable_posts" ADD CONSTRAINT "deliverable_posts_deliverable_id_deliverables_id_fk" FOREIGN KEY ("deliverable_id") REFERENCES "public"."deliverables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "click_events" ADD CONSTRAINT "click_events_link_id_tracking_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."tracking_links"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversion_events" ADD CONSTRAINT "conversion_events_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversion_events" ADD CONSTRAINT "conversion_events_link_id_tracking_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."tracking_links"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversion_events" ADD CONSTRAINT "conversion_events_click_token_click_events_click_token_fk" FOREIGN KEY ("click_token") REFERENCES "public"."click_events"("click_token") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_uploads" ADD CONSTRAINT "evidence_uploads_deliverable_id_deliverables_id_fk" FOREIGN KEY ("deliverable_id") REFERENCES "public"."deliverables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_uploads" ADD CONSTRAINT "evidence_uploads_uploader_user_id_users_id_fk" FOREIGN KEY ("uploader_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metric_snapshots" ADD CONSTRAINT "metric_snapshots_post_id_deliverable_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."deliverable_posts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracking_links" ADD CONSTRAINT "tracking_links_deliverable_id_deliverables_id_fk" FOREIGN KEY ("deliverable_id") REFERENCES "public"."deliverables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bonus_unlocks" ADD CONSTRAINT "bonus_unlocks_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_confirmations" ADD CONSTRAINT "payment_confirmations_settlement_id_settlements_id_fk" FOREIGN KEY ("settlement_id") REFERENCES "public"."settlements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_confirmations" ADD CONSTRAINT "payment_confirmations_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_settlement_id_settlements_id_fk" FOREIGN KEY ("settlement_id") REFERENCES "public"."settlements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settlements" ADD CONSTRAINT "settlements_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stripe_connections" ADD CONSTRAINT "stripe_connections_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_tokens" ADD CONSTRAINT "claim_tokens_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_tokens" ADD CONSTRAINT "claim_tokens_claimed_by_users_id_fk" FOREIGN KEY ("claimed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reliability_events" ADD CONSTRAINT "reliability_events_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_user_id_users_id_fk" FOREIGN KEY ("reporter_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "startups_one_per_owner" ON "startups" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "offers_live" ON "offers" USING btree ("status","listing_ends_at");--> statement-breakpoint
CREATE INDEX "deals_due" ON "deals" USING btree ("status","settle_after");--> statement-breakpoint
CREATE UNIQUE INDEX "deals_promo_unique" ON "deals" USING btree ("startup_id",lower("promo_code")) WHERE "deals"."promo_code" is not null and "deals"."status" not in ('cancelled');--> statement-breakpoint
CREATE INDEX "click_events_link" ON "click_events" USING btree ("link_id","occurred_at");--> statement-breakpoint
CREATE INDEX "conversion_events_link" ON "conversion_events" USING btree ("link_id","event_type") WHERE "conversion_events"."excluded_reason" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "conversion_dedupe" ON "conversion_events" USING btree ("link_id","click_token","event_type") WHERE "conversion_events"."click_token" is not null;--> statement-breakpoint
CREATE INDEX "purchases_deal" ON "purchases" USING btree ("deal_id","status");