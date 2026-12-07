CREATE TABLE "passes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"startup_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"deal_limit" smallint,
	"offer_id" uuid,
	"founding_seat_number" integer,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"reserved_until" timestamp with time zone,
	"polar_checkout_id" text,
	"polar_order_id" text,
	"paid_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "passes_offer_id_unique" UNIQUE("offer_id"),
	CONSTRAINT "passes_founding_seat_number_unique" UNIQUE("founding_seat_number"),
	CONSTRAINT "passes_polar_checkout_id_unique" UNIQUE("polar_checkout_id"),
	CONSTRAINT "passes_polar_order_id_unique" UNIQUE("polar_order_id"),
	CONSTRAINT "passes_kind_check" CHECK ("passes"."kind" in ('campaign', 'founding_annual')),
	CONSTRAINT "passes_status_check" CHECK ("passes"."status" in ('pending_payment', 'active', 'ended', 'refunded', 'failed')),
	CONSTRAINT "passes_amount_check" CHECK ("passes"."amount_cents" >= 0),
	CONSTRAINT "passes_currency_check" CHECK ("passes"."currency" = 'USD'),
	CONSTRAINT "passes_kind_columns_check" CHECK (("passes"."kind" = 'campaign' and "passes"."deal_limit" is not null and "passes"."founding_seat_number" is null and "passes"."ends_at" is null)
        or ("passes"."kind" = 'founding_annual' and "passes"."deal_limit" is not null and "passes"."offer_id" is null))
);
--> statement-breakpoint
ALTER TABLE "passes" ADD CONSTRAINT "passes_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passes" ADD CONSTRAINT "passes_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "passes_startup_idx" ON "passes" USING btree ("startup_id","status");--> statement-breakpoint
CREATE INDEX "passes_pending_idx" ON "passes" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "passes_one_open_annual_unique" ON "passes" USING btree ("startup_id") WHERE "passes"."kind" = 'founding_annual' and "passes"."status" in ('pending_payment', 'active');--> statement-breakpoint
-- Explicit per-table grant (ADR-016 pattern, the form the migration test reads).
GRANT SELECT, INSERT, UPDATE, DELETE ON passes TO bp_app;
