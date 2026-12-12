import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { cents, createdAt, inList, tstz } from "@/db/columns";
import { deliverablePosts, deliverables } from "@/db/schema/deals";
import { startups, users } from "@/db/schema/identity";
import {
  CLICK_KINDS,
  CLICK_UA_CLASSES,
  CONVERSION_EVENT_TYPES,
  CONVERSION_SOURCES,
  METRIC_SOURCES,
  METRIC_VERIFICATIONS,
} from "@/server/domain/enums";

export const trackingLinks = pgTable(
  "tracking_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deliverableId: uuid("deliverable_id")
      .notNull()
      .unique()
      .references(() => deliverables.id),
    code: text("code").notNull().unique(),
    destinationUrl: text("destination_url").notNull(),
    revokedAt: tstz("revoked_at"),
    createdAt: createdAt(),
  },
  // v1.2 replaces the base Crockford base32 check. Collisions get a numeric suffix.
  (t) => [check("tracking_links_code_check", sql`${t.code} ~ '^[a-z0-9][a-z0-9-]{2,39}$'`)],
);

// Append-only.
export const clickEvents = pgTable(
  "click_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    linkId: uuid("link_id")
      .notNull()
      .references(() => trackingLinks.id),
    occurredAt: tstz("occurred_at").notNull().defaultNow(),
    // sha256(ip + daily salt). Raw IPs are never stored.
    ipHash: text("ip_hash").notNull(),
    uaClass: text("ua_class").notNull(),
    isUnique: boolean("is_unique").notNull(),
    excludedReason: text("excluded_reason"),
    // v1.1
    kind: text("kind").notNull().default("outbound_click"),
    // v1.2. Minted on outbound and direct clicks only.
    clickToken: text("click_token").unique(),
  },
  (t) => [
    index("click_events_link").on(t.linkId, t.occurredAt),
    check("click_events_ua_class_check", inList(t.uaClass, CLICK_UA_CLASSES)),
    check("click_events_kind_check", inList(t.kind, CLICK_KINDS)),
  ],
);

// Append-only.
export const conversionEvents = pgTable(
  "conversion_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    // Not a foreign key to pixel_sites.site_id.
    siteId: text("site_id").notNull(),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id),
    // Resolved from click_token (v1.2).
    linkId: uuid("link_id").references(() => trackingLinks.id),
    eventId: text("event_id").notNull(),
    eventType: text("event_type").notNull(),
    occurredAt: tstz("occurred_at").notNull(),
    receivedAt: tstz("received_at").notNull().defaultNow(),
    source: text("source").notNull(),
    // Opaque id the founder chooses.
    userRef: text("user_ref"),
    // Server path only.
    emailSha256: text("email_sha256"),
    // Net of tax. The PRD gives no CHECK (OQ-40).
    valueCents: cents("value_cents"),
    // Null means counted.
    excludedReason: text("excluded_reason"),
    // v1.2
    clickToken: text("click_token").references(() => clickEvents.clickToken),
    evidenceClass: text("evidence_class"),
  },
  (t) => [
    unique("conversion_events_site_event_unique").on(t.siteId, t.eventId),
    index("conversion_events_link")
      .on(t.linkId, t.eventType)
      .where(sql`${t.excludedReason} is null`),
    uniqueIndex("conversion_dedupe")
      .on(t.linkId, t.clickToken, t.eventType)
      .where(sql`${t.clickToken} is not null`),
    check("conversion_events_type_check", inList(t.eventType, CONVERSION_EVENT_TYPES)),
    check("conversion_events_source_check", inList(t.source, CONVERSION_SOURCES)),
  ],
);

// Ingest rate limit (ruling 3: 600 per minute per startup) and the founder-visible dropped count. One row per
// startup per fixed one-minute window. Events over the limit are not stored; they are only counted here.
export const ingestRateWindows = pgTable(
  "ingest_rate_windows",
  {
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id),
    windowStart: tstz("window_start").notNull(),
    acceptedCount: integer("accepted_count").notNull().default(0),
    droppedCount: integer("dropped_count").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.startupId, t.windowStart] }),
    check("ingest_rate_windows_counts_check", sql`${t.acceptedCount} >= 0 and ${t.droppedCount} >= 0`),
  ],
);

export const metricSnapshots = pgTable(
  "metric_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => deliverablePosts.id),
    takenAt: tstz("taken_at").notNull().defaultNow(),
    // mode "number": view counts stay far below 2^53.
    views: bigint("views", { mode: "number" }).notNull(),
    source: text("source").notNull(),
    verification: text("verification").notNull(),
    raw: jsonb("raw").$type<Record<string, unknown>>(),
    // v1.2
    evidenceClass: text("evidence_class"),
  },
  (t) => [
    check("metric_snapshots_views_check", sql`${t.views} >= 0`),
    check("metric_snapshots_source_check", inList(t.source, METRIC_SOURCES)),
    check("metric_snapshots_verification_check", inList(t.verification, METRIC_VERIFICATIONS)),
  ],
);

export const evidenceUploads = pgTable(
  "evidence_uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deliverableId: uuid("deliverable_id")
      .notNull()
      .references(() => deliverables.id),
    uploaderUserId: uuid("uploader_user_id")
      .notNull()
      .references(() => users.id),
    // R2 object key.
    fileKey: text("file_key").notNull(),
    mime: text("mime").notNull(),
    bytes: integer("bytes").notNull(),
    createdAt: createdAt(),
  },
  // 5 MB (C-19).
  (t) => [check("evidence_uploads_bytes_check", sql`${t.bytes} <= 5242880`)],
);
