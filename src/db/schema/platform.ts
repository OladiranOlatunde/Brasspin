import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  primaryKey,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { citext, createdAt, inList, tstz } from "@/db/columns";
import { deals } from "@/db/schema/deals";
import { users } from "@/db/schema/identity";
import { offers } from "@/db/schema/offers";
import {
  AUDIT_ACTOR_KINDS,
  INTEGRITY_FLAG_STATUSES,
  INTEGRITY_SEVERITIES,
  OUTBOX_STATUSES,
  RELIABILITY_EVENT_KINDS,
  RELIABILITY_SUBJECT_TYPES,
} from "@/server/domain/enums";

// Events only. No automatic suspension (D-12, D-24).
export const reliabilityEvents = pgTable(
  "reliability_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    subjectType: text("subject_type").notNull(),
    // Polymorphic; no foreign key.
    subjectId: uuid("subject_id").notNull(),
    kind: text("kind").notNull(),
    dealId: uuid("deal_id").references(() => deals.id),
    occurredAt: tstz("occurred_at").notNull().defaultNow(),
  },
  (t) => [
    check("reliability_events_subject_type_check", inList(t.subjectType, RELIABILITY_SUBJECT_TYPES)),
    check("reliability_events_kind_check", inList(t.kind, RELIABILITY_EVENT_KINDS)),
  ],
);

export const alertSubscriptions = pgTable("alert_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: citext("email").notNull().unique(),
  niches: text("niches").array().notNull().default([]),
  consentAt: tstz("consent_at").notNull(),
  confirmedAt: tstz("confirmed_at"),
  unsubscribedAt: tstz("unsubscribed_at"),
  token: text("token").notNull().unique(),
});

export const notificationsOutbox = pgTable(
  "notifications_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // For example E-15:deal:<id>:v1
    idempotencyKey: text("idempotency_key").notNull().unique(),
    toEmail: citext("to_email").notNull(),
    template: text("template").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    sendAfter: tstz("send_after").notNull().defaultNow(),
    status: text("status").notNull().default("queued"),
    // Max 3, exponential backoff (T15).
    attempts: smallint("attempts").notNull().default(0),
    sentAt: tstz("sent_at"),
    providerMessageId: text("provider_message_id"),
    // Why the last attempt failed, or why a row was suppressed: a short code such as `unknown_kind`.
    // Never an error message, an address or a token (checked below).
    failureClass: text("failure_class"),
  },
  (t) => [
    check("notifications_outbox_status_check", inList(t.status, OUTBOX_STATUSES)),
    check("notifications_outbox_failure_class_check", sql`${t.failureClass} is null or ${t.failureClass} ~ '^[a-z][a-z0-9_]{0,39}$'`),
    // The sender's two queries: the next due queued row, and today's sends (the daily cap).
    index("notifications_outbox_due_idx").on(t.sendAfter).where(sql`${t.status} = 'queued'`),
    index("notifications_outbox_sent_at_idx").on(t.sentAt).where(sql`${t.status} = 'sent'`),
  ],
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    receivedAt: tstz("received_at").notNull().defaultNow(),
    // Unprocessed for more than 15 minutes raises INV-07.
    processedAt: tstz("processed_at"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  },
  (t) => [unique("webhook_events_provider_event_unique").on(t.provider, t.eventId)],
);

export const integrityFlags = pgTable(
  "integrity_flags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // For example IR-10
    ruleCode: text("rule_code").notNull(),
    severity: text("severity").notNull(),
    entityType: text("entity_type").notNull(),
    // Cannot reference bigserial entities (OQ-41).
    entityId: uuid("entity_id").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("open"),
    createdAt: createdAt(),
  },
  (t) => [
    check("integrity_flags_severity_check", inList(t.severity, INTEGRITY_SEVERITIES)),
    check("integrity_flags_status_check", inList(t.status, INTEGRITY_FLAG_STATUSES)),
  ],
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterUserId: uuid("reporter_user_id").references(() => users.id),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    reason: text("reason").notNull(),
    // The PRD gives no CHECK for this column (OQ-44).
    status: text("status").notNull().default("open"),
    createdAt: createdAt(),
  },
  (t) => [check("reports_reason_length_check", sql`char_length(${t.reason}) <= 500`)],
);

// Append-only.
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    // No foreign key.
    actorUserId: uuid("actor_user_id"),
    actorKind: text("actor_kind").notNull(),
    // For example deal.transition, settlement.issue
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id"),
    before: jsonb("before").$type<Record<string, unknown>>(),
    after: jsonb("after").$type<Record<string, unknown>>(),
    requestId: text("request_id"),
    createdAt: createdAt(),
  },
  (t) => [check("audit_log_actor_kind_check", inList(t.actorKind, AUDIT_ACTOR_KINDS))],
);

// v1.1. Seeded-draft claim tokens (C-44, 14 days).
export const claimTokens = pgTable("claim_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  offerId: uuid("offer_id")
    .notNull()
    .references(() => offers.id),
  tokenHash: text("token_hash").notNull().unique(),
  targetEmailHash: text("target_email_hash").notNull(),
  expiresAt: tstz("expires_at").notNull(),
  claimedBy: uuid("claimed_by").references(() => users.id),
  claimedAt: tstz("claimed_at"),
  suppressed: boolean("suppressed").notNull().default(false),
});

// R15 (ADR-016): sign-in and API rate-limit counts in Postgres. `key` is a keyed hash of scope and
// value, never a raw email or address. NOT append-only: the application role needs UPDATE and
// DELETE here. Old windows are purged opportunistically on write.
export const rateLimitCounters = pgTable(
  "rate_limit_counters",
  {
    key: text("key").notNull(),
    windowStart: tstz("window_start").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.key, t.windowStart] }),
    check("rate_limit_counters_count_check", sql`${t.count} >= 0`),
  ],
);

// OQ-56 (approved), ADR-016 section 2.3: one row per (user, route, Idempotency-Key). Not
// append-only: a claim is released on failure and expired rows are purged, so the application role
// needs UPDATE and DELETE here. `request_hash` is the SHA-256 of the canonical request body; the
// same key with a different body is refused. A completed row holds the 2xx response to replay.
export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // The concrete request path, so one key on two offers is two scopes.
    route: text("route").notNull(),
    key: text("key").notNull(),
    requestHash: text("request_hash").notNull(),
    status: text("status").notNull().default("in_progress"),
    responseStatus: smallint("response_status"),
    responseBody: text("response_body"),
    responseContentType: text("response_content_type"),
    createdAt: createdAt(),
    expiresAt: tstz("expires_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.route, t.key] }),
    check("idempotency_keys_status_check", sql`${t.status} in ('in_progress', 'completed')`),
    check("idempotency_keys_key_length_check", sql`char_length(${t.key}) between 1 and 255`),
    // A completed row has a response to replay; an in-progress row has none.
    check(
      "idempotency_keys_response_check",
      sql`(${t.status} = 'completed') = (${t.responseStatus} is not null and ${t.responseBody} is not null)`,
    ),
    index("idempotency_keys_expires_idx").on(t.expiresAt),
  ],
);
