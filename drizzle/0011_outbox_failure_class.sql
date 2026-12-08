ALTER TABLE "notifications_outbox" ADD COLUMN "failure_class" text;--> statement-breakpoint
CREATE INDEX "notifications_outbox_due_idx" ON "notifications_outbox" USING btree ("send_after") WHERE "notifications_outbox"."status" = 'queued';--> statement-breakpoint
CREATE INDEX "notifications_outbox_sent_at_idx" ON "notifications_outbox" USING btree ("sent_at") WHERE "notifications_outbox"."status" = 'sent';--> statement-breakpoint
ALTER TABLE "notifications_outbox" ADD CONSTRAINT "notifications_outbox_failure_class_check" CHECK ("notifications_outbox"."failure_class" is null or "notifications_outbox"."failure_class" ~ '^[a-z][a-z0-9_]{0,39}$');
