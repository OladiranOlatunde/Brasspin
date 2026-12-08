ALTER TABLE "deals" ADD COLUMN "canon_version" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "receipts" ADD COLUMN "canon_version" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "settlements" ADD COLUMN "canon_version" smallint DEFAULT 1 NOT NULL;