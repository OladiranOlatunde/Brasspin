import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  numeric,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { bytea, citext, createdAt, inList, tstz } from "@/db/columns";
import {
  ACTIVE_DEALS_BANDS,
  MEDIAN_VIEWS_SOURCES,
  SOCIAL_PLATFORMS,
  SOCIAL_VERIFICATIONS,
  USER_STATUSES,
} from "@/server/domain/enums";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: citext("email").notNull().unique(),
    // Property name is `emailVerified` because the Auth.js Drizzle adapter reads it
    // by that name (OQ-48). The column keeps the PRD name.
    emailVerified: tstz("email_verified_at"),
    name: text("name"),
    isFounder: boolean("is_founder").notNull().default(false),
    isCreator: boolean("is_creator").notNull().default(false),
    status: text("status").notNull().default("active"),
    adultAttestedAt: tstz("adult_attested_at"),
    createdAt: createdAt(),
    deletedAt: tstz("deleted_at"),
  },
  (t) => [check("users_status_check", inList(t.status, USER_STATUSES))],
);

export const startups = pgTable(
  "startups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    websiteUrl: text("website_url").notNull(),
    pitch: text("pitch"),
    logoKey: text("logo_key"),
    country: text("country"),
    // 1..30 by the PRD comment; the PRD gives no CHECK (OQ-23), so none is added.
    foundingPartnerNumber: integer("founding_partner_number").unique(),
    createdAt: createdAt(),
    // v1.1. Derived; refreshed by tick T20.
    medianReplyHours: numeric("median_reply_hours", { precision: 6, scale: 1 }),
  },
  (t) => [
    check("startups_name_length_check", sql`char_length(${t.name}) between 2 and 80`),
    check("startups_pitch_length_check", sql`char_length(${t.pitch}) <= 120`),
    uniqueIndex("startups_one_per_owner").on(t.ownerUserId),
  ],
);

export const pixelSites = pgTable(
  "pixel_sites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    startupId: uuid("startup_id")
      .notNull()
      .unique()
      .references(() => startups.id),
    // Public id, for example bp_site_9f3k...
    siteId: text("site_id").notNull().unique(),
    domains: text("domains").array().notNull(),
    // AES-256-GCM ciphertext; used for HMAC server events.
    secretEnc: bytea("secret_enc").notNull(),
    // PRD 10.8.4: after a rotation the old secret keeps verifying for 24 hours. Both are null until the first rotation.
    secretPrevEnc: bytea("secret_prev_enc"),
    secretRotatedAt: tstz("secret_rotated_at"),
    verifiedAt: tstz("verified_at"),
    lastEventAt: tstz("last_event_at"),
    createdAt: createdAt(),
  },
  (t) => [check("pixel_sites_domains_check", sql`cardinality(${t.domains}) between 1 and 3`)],
);

export const creators = pgTable(
  "creators",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id),
    handle: text("handle").notNull().unique(),
    displayName: text("display_name").notNull(),
    bio: text("bio"),
    niches: text("niches").array().notNull().default([]),
    languages: text("languages").array().notNull().default([]),
    country: text("country"),
    createdAt: createdAt(),
    // v1.1
    formats: text("formats").array().notNull().default([]),
    audienceCountries: text("audience_countries").array().notNull().default([]),
    activeDealsBand: text("active_deals_band"),
  },
  (t) => [
    check("creators_handle_check", sql`${t.handle} ~ '^[a-z0-9-]{3,30}$'`),
    check("creators_bio_length_check", sql`char_length(${t.bio}) <= 280`),
    check("creators_audience_countries_check", sql`cardinality(${t.audienceCountries}) <= 3`),
    check("creators_active_deals_band_check", inList(t.activeDealsBand, ACTIVE_DEALS_BANDS)),
  ],
);

export const socialAccounts = pgTable(
  "social_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    creatorId: uuid("creator_id")
      .notNull()
      .references(() => creators.id),
    platform: text("platform").notNull(),
    handle: text("handle").notNull(),
    // For example the YouTube channelId once verified.
    platformUserId: text("platform_user_id"),
    verification: text("verification").notNull().default("self_reported"),
    verifyCode: text("verify_code"),
    verifiedAt: tstz("verified_at"),
    createdAt: createdAt(),
    // v1.1. Derived.
    medianViewsLast10: integer("median_views_last10"),
    medianViewsSource: text("median_views_source"),
  },
  (t) => [
    unique("social_accounts_platform_handle_unique").on(t.platform, t.handle),
    check("social_accounts_platform_check", inList(t.platform, SOCIAL_PLATFORMS)),
    check("social_accounts_verification_check", inList(t.verification, SOCIAL_VERIFICATIONS)),
    check("social_accounts_median_source_check", inList(t.medianViewsSource, MEDIAN_VIEWS_SOURCES)),
  ],
);
