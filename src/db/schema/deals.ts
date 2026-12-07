import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { createdAt, inList, tstz } from "@/db/columns";
import { creators, socialAccounts, startups } from "@/db/schema/identity";
import { offers } from "@/db/schema/offers";
import {
  ACTIVE_DEALS_BANDS,
  APPLICATION_STATUSES,
  DEADLINE_EXTENSION_STATUSES,
  DEAL_STATUSES,
  DELIVERABLE_STATUSES,
  FEEDBACK_ROLES,
  LINK_MODES,
  POST_LIVE_STATUSES,
  POST_PLATFORMS,
  USES_PRODUCT_ANSWERS,
} from "@/server/domain/enums";

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id),
    creatorId: uuid("creator_id")
      .notNull()
      .references(() => creators.id),
    pitch: text("pitch").notNull(),
    usesProduct: text("uses_product").notNull(),
    usesNote: text("uses_note"),
    workLinks: text("work_links").array().notNull().default([]),
    // No CHECK in the PRD (OQ-16).
    platform: text("platform").notNull(),
    socialAccountId: uuid("social_account_id").references(() => socialAccounts.id),
    activeDealsSelfReported: text("active_deals_self_reported"),
    status: text("status").notNull().default("submitted"),
    decidedAt: tstz("decided_at"),
    createdAt: createdAt(),
    // v1.2
    comprehensionNote: text("comprehension_note"),
    // Which of the offer's angle cards the creator would take (US-04). Null is "my own". Same
    // name and meaning as deals.angle_index; 0-based, so below C-15 (three cards).
    angleIndex: smallint("angle_index"),
  },
  (t) => [
    unique("applications_offer_creator_unique").on(t.offerId, t.creatorId),
    check("applications_pitch_length_check", sql`char_length(${t.pitch}) <= 500`),
    check("applications_uses_product_check", inList(t.usesProduct, USES_PRODUCT_ANSWERS)),
    check("applications_uses_note_length_check", sql`char_length(${t.usesNote}) <= 200`),
    check(
      "applications_active_deals_check",
      inList(t.activeDealsSelfReported, ACTIVE_DEALS_BANDS),
    ),
    check("applications_status_check", inList(t.status, APPLICATION_STATUSES)),
    check(
      "applications_comprehension_note_length_check",
      sql`char_length(${t.comprehensionNote}) <= 200`,
    ),
    check("applications_angle_index_check", sql`${t.angleIndex} between 0 and 2`),
  ],
);

// terms_snapshot is frozen at acceptance and holds money as integer cents.
// A statement issues only if the hash of terms_snapshot equals terms_hash (INV-13).
export const deals = pgTable(
  "deals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id),
    // Null for free rebooks.
    applicationId: uuid("application_id")
      .unique()
      .references(() => applications.id),
    rebookedFromDealId: uuid("rebooked_from_deal_id").references((): AnyPgColumn => deals.id),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id),
    creatorId: uuid("creator_id")
      .notNull()
      .references(() => creators.id),
    // R9 (ADR-010): the default is the creator-confirmation state, so a deal inserted without a
    // status can never skip confirmation. Transition code still sets the state explicitly, and a
    // free rebook sets `invited`.
    status: text("status").notNull().default("awaiting_confirmation"),
    termsSnapshot: jsonb("terms_snapshot").$type<Record<string, unknown>>().notNull(),
    termsHash: text("terms_hash").notNull(),
    // OQ-62: the canonical JSON rules version that produced terms_hash. Verify with this, not the current one.
    canonVersion: smallint("canon_version").notNull().default(1),
    // Null until the founder decides.
    founderDecisionAcceptReported: boolean("founder_decision_accept_reported"),
    measurementDays: smallint("measurement_days").notNull(),
    attributionDays: smallint("attribution_days").notNull(),
    // Two definitions exist in the PRD (OQ-47).
    settleAfter: tstz("settle_after"),
    reviewDeadline: tstz("review_deadline"),
    acceptedAt: tstz("accepted_at").notNull().defaultNow(),
    createdAt: createdAt(),
    // v1.1
    angleIndex: smallint("angle_index"),
    promoCode: text("promo_code"),
    hookLine: text("hook_line"),
    linkMode: text("link_mode").notNull().default("wrapper"),
    founderNote: text("founder_note"),
    kitVersion: integer("kit_version").notNull().default(1),
    // v1.2 (F-47)
    confirmBy: tstz("confirm_by"),
    confirmedAt: tstz("confirmed_at"),
  },
  (t) => [
    index("deals_due").on(t.status, t.settleAfter),
    uniqueIndex("deals_promo_unique")
      .on(t.startupId, sql`lower(${t.promoCode})`)
      .where(sql`${t.promoCode} is not null and ${t.status} not in ('cancelled')`),
    check("deals_status_check", inList(t.status, DEAL_STATUSES)),
    check("deals_hook_line_length_check", sql`char_length(${t.hookLine}) <= 90`),
    check("deals_link_mode_check", inList(t.linkMode, LINK_MODES)),
    check("deals_founder_note_length_check", sql`char_length(${t.founderNote}) <= 500`),
  ],
);

export const deliverables = pgTable(
  "deliverables",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dealId: uuid("deal_id")
      .notNull()
      .references(() => deals.id),
    seq: smallint("seq").notNull(),
    title: text("title").notNull(),
    dueAt: tstz("due_at").notNull(),
    status: text("status").notNull().default("pending"),
    draftUrl: text("draft_url"),
    // Starts the measurement window (PRD 10.7.4).
    firstPostedAt: tstz("first_posted_at"),
    approvedAt: tstz("approved_at"),
    fixRequestedAt: tstz("fix_requested_at"),
    overdueFlaggedAt: tstz("overdue_flagged_at"),
  },
  (t) => [
    unique("deliverables_deal_seq_unique").on(t.dealId, t.seq),
    check("deliverables_status_check", inList(t.status, DELIVERABLE_STATUSES)),
  ],
);

// Cross-posts of the same deliverable.
export const deliverablePosts = pgTable(
  "deliverable_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deliverableId: uuid("deliverable_id")
      .notNull()
      .references(() => deliverables.id),
    platform: text("platform").notNull(),
    url: text("url").notNull(),
    platformPostId: text("platform_post_id"),
    ownerVerified: boolean("owner_verified").notNull().default(false),
    postedAt: tstz("posted_at").notNull(),
    disclosureAttested: boolean("disclosure_attested").notNull(),
    // Founder decision (5 Dec 2026): what the YouTube check last found. Null until a YouTube post
    // has been checked; other platforms stay null (creator-reported).
    liveCheckedAt: tstz("live_checked_at"),
    liveStatus: text("live_status"),
  },
  (t) => [
    unique("deliverable_posts_deliverable_url_unique").on(t.deliverableId, t.url),
    check("deliverable_posts_platform_check", inList(t.platform, POST_PLATFORMS)),
    check("deliverable_posts_live_status_check", inList(t.liveStatus, POST_LIVE_STATUSES)),
  ],
);

// v1.2 (F-45). One request per deliverable.
export const deadlineExtensions = pgTable(
  "deadline_extensions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deliverableId: uuid("deliverable_id")
      .notNull()
      .unique()
      .references(() => deliverables.id),
    requestedDays: smallint("requested_days").notNull(),
    status: text("status").notNull(),
    requestedAt: tstz("requested_at").notNull().defaultNow(),
    decidedAt: tstz("decided_at"),
  },
  (t) => [
    check("deadline_extensions_days_check", sql`${t.requestedDays} between 1 and 7`),
    check("deadline_extensions_status_check", inList(t.status, DEADLINE_EXTENSION_STATUSES)),
  ],
);

// v1.1. Private; counts become public at C-43.
export const dealFeedback = pgTable(
  "deal_feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dealId: uuid("deal_id")
      .notNull()
      .references(() => deals.id),
    fromRole: text("from_role").notNull(),
    chip1: boolean("chip_1"),
    chip2: boolean("chip_2"),
    chip3: boolean("chip_3"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("deal_feedback_deal_role_unique").on(t.dealId, t.fromRole),
    check("deal_feedback_from_role_check", inList(t.fromRole, FEEDBACK_ROLES)),
  ],
);
