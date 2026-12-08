CREATE TABLE "deal_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"startup_id" uuid NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"invitee_email" "citext",
	"invitee_email_hash" text NOT NULL,
	"token_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"terms_snapshot" jsonb NOT NULL,
	"terms_hash" text NOT NULL,
	"canon_version" smallint DEFAULT 1 NOT NULL,
	"promo_code" text,
	"founder_note" text,
	"send_count" smallint DEFAULT 1 NOT NULL,
	"last_sent_at" timestamp with time zone NOT NULL,
	"accepted_deal_id" uuid,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deal_invites_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "deal_invites_status_check" CHECK ("deal_invites"."status" in ('pending', 'accepted', 'declined', 'revoked', 'expired')),
	CONSTRAINT "deal_invites_note_length_check" CHECK (char_length("deal_invites"."founder_note") <= 500),
	CONSTRAINT "deal_invites_send_count_check" CHECK ("deal_invites"."send_count" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "invite_suppressions" (
	"email_hash" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deal_invites" ADD CONSTRAINT "deal_invites_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deal_invites" ADD CONSTRAINT "deal_invites_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deal_invites" ADD CONSTRAINT "deal_invites_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deal_invites" ADD CONSTRAINT "deal_invites_accepted_deal_id_deals_id_fk" FOREIGN KEY ("accepted_deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deal_invites_offer_status_idx" ON "deal_invites" USING btree ("offer_id","status");--> statement-breakpoint
CREATE INDEX "deal_invites_expiry_idx" ON "deal_invites" USING btree ("status","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "deal_invites_pending_address_unique" ON "deal_invites" USING btree ("offer_id","invitee_email_hash") WHERE "deal_invites"."status" = 'pending';--> statement-breakpoint
-- Explicit per-table grant (ADR-016 pattern, the form the migration test reads). The service only ever inserts
-- and updates invites and never deletes them.
GRANT SELECT, INSERT, UPDATE, DELETE ON deal_invites, invite_suppressions TO bp_app;
