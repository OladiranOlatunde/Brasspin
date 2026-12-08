CREATE TABLE "ingest_rate_windows" (
	"startup_id" uuid NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"accepted_count" integer DEFAULT 0 NOT NULL,
	"dropped_count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ingest_rate_windows_startup_id_window_start_pk" PRIMARY KEY("startup_id","window_start"),
	CONSTRAINT "ingest_rate_windows_counts_check" CHECK ("ingest_rate_windows"."accepted_count" >= 0 and "ingest_rate_windows"."dropped_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "pixel_sites" ADD COLUMN "secret_prev_enc" "bytea";--> statement-breakpoint
ALTER TABLE "pixel_sites" ADD COLUMN "secret_rotated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ingest_rate_windows" ADD CONSTRAINT "ingest_rate_windows_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Explicit per-table grant (ADR-016 pattern, the form the migration test reads). Old windows are pruned.
GRANT SELECT, INSERT, UPDATE, DELETE ON ingest_rate_windows TO bp_app;
