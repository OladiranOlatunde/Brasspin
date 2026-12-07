import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { bytea, cents, createdAt, inList, tstz } from "@/db/columns";
import { deals } from "@/db/schema/deals";
import { startups, users } from "@/db/schema/identity";
import {
  BONUS_LADDERS,
  BONUS_UNLOCK_STATES,
  PAYMENT_CONFIRMATION_KINDS,
  PURCHASE_SOURCES,
  PURCHASE_STATUSES,
  REVENUE_DISPLAYS,
  STRIPE_CONNECTION_STATUSES,
} from "@/server/domain/enums";

// Append-only. Versioned statements. No status column: statement state is derived
// from versions and payment_confirmations rows (PRD 10.5.5).
export const settlements = pgTable(
  "settlements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dealId: uuid("deal_id")
      .notNull()
      .references(() => deals.id),
    version: smallint("version").notNull(),
    termsHash: text("terms_hash").notNull(),
    // OQ-62: canonical JSON rules version behind terms_hash and inputs_hash.
    canonVersion: smallint("canon_version").notNull().default(1),
    // Metrics and decision used.
    inputs: jsonb("inputs").$type<Record<string, unknown>>().notNull(),
    // SHA-256 of canonical JSON (INV-09).
    inputsHash: text("inputs_hash").notNull(),
    // Each line's `cents` must sum to total_cents (INV-02).
    lines: jsonb("lines").$type<unknown[]>().notNull(),
    baseCents: cents("base_cents").notNull(),
    bonusCents: cents("bonus_cents").notNull(),
    // Must be at most terms_snapshot.totalCapCents (INV-03); enforced by the engine.
    totalCents: cents("total_cents").notNull(),
    excludedWouldAddCents: cents("excluded_would_add_cents").notNull().default(0),
    revisionReason: text("revision_reason"),
    issuedAt: tstz("issued_at").notNull().defaultNow(),
  },
  (t) => [unique("settlements_deal_version_unique").on(t.dealId, t.version)],
);

// Append-only.
export const paymentConfirmations = pgTable(
  "payment_confirmations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    settlementId: uuid("settlement_id")
      .notNull()
      .references(() => settlements.id),
    kind: text("kind").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    method: text("method"),
    reference: text("reference"),
    // Amount the founder says was paid.
    amountCents: cents("amount_cents"),
    reason: text("reason"),
    createdAt: createdAt(),
  },
  (t) => [check("payment_confirmations_kind_check", inList(t.kind, PAYMENT_CONFIRMATION_KINDS))],
);

// Append-only, except is_public, show_spend, allow_search_engines and voided_at.
export const receipts = pgTable("receipts", {
  id: uuid("id").primaryKey().defaultRandom(),
  dealId: uuid("deal_id")
    .notNull()
    .unique()
    .references(() => deals.id),
  settlementId: uuid("settlement_id")
    .notNull()
    .references(() => settlements.id),
  // Creator controls.
  isPublic: boolean("is_public").notNull().default(false),
  allowSearchEngines: boolean("allow_search_engines").notNull().default(false),
  // Founder controls.
  showSpend: boolean("show_spend").notNull().default(false),
  // Canonical receipt data. May contain money in cents.
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  contentHash: text("content_hash").notNull(),
  // OQ-62: canonical JSON rules version behind content_hash.
  canonVersion: smallint("canon_version").notNull().default(1),
  // Operator action.
  voidedAt: tstz("voided_at"),
  createdAt: createdAt(),
});

// v1.1. Restricted read-only key, envelope-encrypted.
export const stripeConnections = pgTable(
  "stripe_connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    startupId: uuid("startup_id")
      .notNull()
      .unique()
      .references(() => startups.id),
    // Never selectable by the application role except through the sync job's service role.
    keyCiphertext: bytea("key_ciphertext").notNull(),
    keyLast4: text("key_last4").notNull(),
    status: text("status").notNull(),
    verifiedAt: tstz("verified_at"),
    lastSyncAt: tstz("last_sync_at"),
    lastError: text("last_error"),
    showVerifiedRevenue: boolean("show_verified_revenue").notNull().default(false),
    revenueDisplay: text("revenue_display").notNull().default("band"),
    createdAt: createdAt(),
  },
  (t) => [
    check("stripe_connections_status_check", inList(t.status, STRIPE_CONNECTION_STATUSES)),
    check("stripe_connections_revenue_display_check", inList(t.revenueDisplay, REVENUE_DISPLAYS)),
  ],
);

// v1.1. Verified purchases carrying a creator code.
export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dealId: uuid("deal_id")
      .notNull()
      .references(() => deals.id),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id),
    source: text("source").notNull(),
    // Payment intent, invoice or event id.
    externalId: text("external_id").notNull(),
    // Hashed customer identifier.
    customerRef: text("customer_ref").notNull(),
    // Net of tax.
    amountCents: cents("amount_cents").notNull(),
    refundedCents: cents("refunded_cents").notNull().default(0),
    // Lower case here; offer_payments uses upper case (OQ-40).
    currency: text("currency").notNull().default("usd"),
    occurredAt: tstz("occurred_at").notNull(),
    // occurred_at + REFUND_HOLD_DAYS (C-37).
    holdUntil: tstz("hold_until").notNull(),
    status: text("status").notNull().default("qualifying"),
    excludedReason: text("excluded_reason"),
    // v1.2
    evidenceClass: text("evidence_class"),
  },
  (t) => [
    unique("purchases_startup_source_external_unique").on(t.startupId, t.source, t.externalId),
    index("purchases_deal").on(t.dealId, t.status),
    check("purchases_source_check", inList(t.source, PURCHASE_SOURCES)),
    check("purchases_amount_check", sql`${t.amountCents} >= 0`),
    check("purchases_refunded_check", sql`${t.refundedCents} >= 0`),
    check("purchases_currency_check", sql`${t.currency} = 'usd'`),
    check("purchases_status_check", inList(t.status, PURCHASE_STATUSES)),
  ],
);

// v1.1. Derived: one row per ladder tier reached. Recomputed by tick T18.
export const bonusUnlocks = pgTable(
  "bonus_unlocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dealId: uuid("deal_id")
      .notNull()
      .references(() => deals.id),
    ladder: text("ladder").notNull(),
    tierIndex: smallint("tier_index").notNull(),
    amountCents: cents("amount_cents").notNull(),
    state: text("state").notNull(),
    firstReachedAt: tstz("first_reached_at").notNull().defaultNow(),
    notifiedAt: tstz("notified_at"),
  },
  (t) => [
    unique("bonus_unlocks_deal_ladder_tier_unique").on(t.dealId, t.ladder, t.tierIndex),
    check("bonus_unlocks_ladder_check", inList(t.ladder, BONUS_LADDERS)),
    check("bonus_unlocks_state_check", inList(t.state, BONUS_UNLOCK_STATES)),
  ],
);
