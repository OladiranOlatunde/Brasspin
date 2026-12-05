CREATE TABLE "rate_limit_counters" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limit_counters_key_window_start_pk" PRIMARY KEY("key","window_start"),
	CONSTRAINT "rate_limit_counters_count_check" CHECK ("rate_limit_counters"."count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "title" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "product_url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "objective" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "deliverable_type" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "audience_problem" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "must_show" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "no_go" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "platforms" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "usage_rights" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "terms" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "slots_total" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "deals" ALTER COLUMN "status" SET DEFAULT 'awaiting_confirmation';--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_published_complete_check" CHECK ("offers"."status" = 'draft' or (
        "offers"."title" is not null and "offers"."product_url" is not null and "offers"."objective" is not null
        and "offers"."deliverable_type" is not null and "offers"."audience_problem" is not null
        and "offers"."must_show" is not null and "offers"."no_go" is not null and "offers"."platforms" is not null
        and "offers"."usage_rights" is not null and "offers"."terms" is not null and "offers"."slots_total" is not null
      ));