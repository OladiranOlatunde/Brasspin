ALTER TABLE "deliverable_posts" ADD COLUMN "live_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "deliverable_posts" ADD COLUMN "live_status" text;--> statement-breakpoint
ALTER TABLE "deliverable_posts" ADD CONSTRAINT "deliverable_posts_live_status_check" CHECK ("deliverable_posts"."live_status" in ('live', 'not_live', 'unknown'));