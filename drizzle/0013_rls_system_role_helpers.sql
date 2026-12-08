-- ADR-042 (row-level security), step 1 of 2: the system login role and the three identity helpers. NO table has RLS
-- enabled and NO policy exists after this migration, so no query changes behaviour. The next migration enables RLS and
-- creates the policies on deal_invites, passes and deals, in the same PR that moves the services onto withTenant and
-- withSystem (a table with RLS and no identity returns nothing).
--
-- bp_system is the role for callers that act for nobody or for a credential other than a session: webhooks, the tick,
-- the operator area, event ingest, the Auth.js adapter, token pages. It is a SEPARATE LOGIN, not a member of bp_app and
-- bp_app is not a member of it, so a connection made with the bp_app password cannot become bp_system (SET ROLE needs
-- membership). It is created NOLOGIN with no password, like bp_app in 0004: an operator gives it a login out of band,
--   ALTER ROLE bp_system LOGIN PASSWORD '...';
-- and DATABASE_SYSTEM_URL then uses it. It is NOBYPASSRLS: when policies exist it is bound by them and holds only the
-- grants below.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bp_system') THEN
    CREATE ROLE bp_system NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO bp_system;
--> statement-breakpoint
-- Grants for the first policy group only (ADR-042 section 4: system inserts deals from an invite and updates passes and
-- invites). Select, insert and update; never delete, truncate or the append-only tables. Each later group migration adds
-- the grants its tables need, so the role never holds more than a policy PR has reviewed.
GRANT SELECT, INSERT, UPDATE ON deal_invites, passes, deals TO bp_system;
--> statement-breakpoint

-- The request identity, read by policies. SECURITY DEFINER with a pinned search_path: the lookups on startups and creators
-- bypass RLS (the owner is not forced, ADR-042 section 3.5), so a policy on one table never recurses into another, and a
-- caller cannot redirect them with search_path. STABLE, so a policy written as (select app_startup_id()) is evaluated once
-- per statement. They return only the caller's own ids. An unset, empty or malformed app.user_id is "nobody" (null), and
-- `x = null` is never true.
CREATE OR REPLACE FUNCTION public.app_user_id() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
    SELECT CASE
      WHEN pg_catalog.current_setting('app.user_id', true) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN pg_catalog.current_setting('app.user_id', true)::uuid
    END
  $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.app_startup_id() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$ SELECT s.id FROM public.startups s WHERE s.owner_user_id = public.app_user_id() LIMIT 1 $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.app_creator_id() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$ SELECT c.id FROM public.creators c WHERE c.user_id = public.app_user_id() LIMIT 1 $$;
--> statement-breakpoint
-- A new function is executable by PUBLIC by default. Only bp_app may call the helpers.
REVOKE ALL ON FUNCTION public.app_user_id(), public.app_startup_id(), public.app_creator_id() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.app_user_id(), public.app_startup_id(), public.app_creator_id() TO bp_app;
