-- R15 (ADR-016, data-model.md section 9): the runtime role and what it may do.
--
-- Two roles. The OWNER runs migrations and owns every object; the app never uses it. `bp_app` is
-- the runtime role: not an owner, not a superuser, no BYPASSRLS, no CREATE. It is created here
-- with NOLOGIN and no password, because a secret does not belong in a migration. An operator
-- gives it a login and a password out of band, for example
--   ALTER ROLE bp_app LOGIN PASSWORD '...';
-- and the app's DATABASE_URL then uses bp_app, while migrations use DATABASE_MIGRATION_URL.
--
-- Grants are explicit per table, never ALTER DEFAULT PRIVILEGES, so a table added later is not
-- writable by the app until a migration says so. A static test fails if a migration creates a
-- table that no grant below names.
--
-- This stops the application role from rewriting trust data. It does not stop anyone holding the
-- owner credentials or the database host.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bp_app') THEN
    CREATE ROLE bp_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO bp_app;
--> statement-breakpoint

-- Append-only: read and insert only. UPDATE, DELETE and TRUNCATE are not granted.
GRANT SELECT, INSERT ON audit_log, settlements, payment_confirmations, receipts, click_events, conversion_events TO bp_app;
--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log, settlements, payment_confirmations, receipts, click_events, conversion_events FROM bp_app;
--> statement-breakpoint
-- A receipt is append-only except the four columns its parties and the operator control.
GRANT UPDATE (is_public, allow_search_engines, show_spend, voided_at) ON receipts TO bp_app;
--> statement-breakpoint

-- Everything else: ordinary read and write. TRUNCATE is never granted.
GRANT SELECT, INSERT, UPDATE, DELETE ON
  accounts, alert_subscriptions, applications, bonus_unlocks, claim_tokens, creators,
  deadline_extensions, deal_feedback, deals, deliverable_posts, deliverables, evidence_uploads,
  integrity_flags, metric_snapshots, notifications_outbox, offer_payments, offers, pixel_sites,
  purchases, rate_limit_counters, reliability_events, reports, sessions, social_accounts,
  startups, stripe_connections, tracking_links, users, verification_tokens, webhook_events
  TO bp_app;
--> statement-breakpoint

-- The four tables with a serial id: inserting needs the sequence.
GRANT USAGE, SELECT ON SEQUENCE audit_log_id_seq, click_events_id_seq, conversion_events_id_seq, reliability_events_id_seq TO bp_app;
