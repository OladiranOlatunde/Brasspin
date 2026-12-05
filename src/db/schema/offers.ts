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
  uuid,
} from "drizzle-orm/pg-core";
import { cents, createdAt, inList, tstz } from "@/db/columns";
import { startups } from "@/db/schema/identity";
import {
  ACCOUNT_TYPES,
  COMMERCIAL_SOURCES,
  DELIVERABLE_TYPES,
  LINK_MODES,
  MEASUREMENT_DAY_OPTIONS,
  OBJECTIVES,
  OFFER_PAYMENT_STATUSES,
  OFFER_STATUSES,
  PAYMENT_DUE_DAY_OPTIONS,
  PAYOUT_SCHEDULES,
  PRODUCT_STATES,
} from "@/server/domain/enums";

// `terms` and `terms_snapshot` hold money inside jsonb as integer cents
// (baseCents, totalCapCents, bonus capCents, tier amountCents). The Zod Terms
// schema and validateTerms enforce that (PRD Appendix E); the database cannot.
export const offers = pgTable(
  "offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id),
    slug: text("slug").notNull().unique(),
    status: text("status").notNull().default("draft"),
    title: text("title"),
    productUrl: text("product_url"),
    objective: text("objective"),
    deliverableType: text("deliverable_type"),
    audienceProblem: text("audience_problem"),
    mustShow: text("must_show"),
    noGo: text("no_go"),
    angleCards: jsonb("angle_cards").$type<unknown[]>().notNull().default([]),
    contentFormats: text("content_formats").array().notNull().default([]),
    targetRegions: text("target_regions").array().notNull().default([]),
    targetLanguages: text("target_languages").array().notNull().default([]),
    platforms: text("platforms").array(),
    minFollowers: integer("min_followers"),
    followerMinIsRequired: boolean("follower_min_is_required").notNull().default(false),
    beginnerFriendly: boolean("beginner_friendly").notNull().default(false),
    // {organic_repost, paid_ads_days, spark_code, cross_post, collab_post}
    usageRights: jsonb("usage_rights").$type<Record<string, unknown>>(),
    terms: jsonb("terms").$type<Record<string, unknown>>(),
    measurementDays: smallint("measurement_days").notNull().default(14),
    attributionDays: smallint("attribution_days").notNull().default(14),
    slotsTotal: smallint("slots_total"),
    slotsFilled: smallint("slots_filled").notNull().default(0),
    requireDraftLink: boolean("require_draft_link").notNull().default(false),
    disclosureRequired: boolean("disclosure_required").notNull().default(true),
    linkMode: text("link_mode").notNull().default("wrapper"),
    couponCode: text("coupon_code"),
    isFoundingListing: boolean("is_founding_listing").notNull().default(false),
    listingStartsAt: tstz("listing_starts_at"),
    listingEndsAt: tstz("listing_ends_at"),
    extensionUsed: boolean("extension_used").notNull().default(false),
    createdAt: createdAt(),
    // v1.1
    wrapperHeadline: text("wrapper_headline"),
    wrapperSubheadline: text("wrapper_subheadline"),
    demoVideoUrl: text("demo_video_url"),
    ctaLabel: text("cta_label").notNull().default("Try it"),
    suggestedCta: text("suggested_cta"),
    productInFirst15s: boolean("product_in_first_15s").notNull().default(false),
    experimentMode: boolean("experiment_mode").notNull().default(false),
    payoutSchedule: text("payout_schedule").notNull().default("on_completion"),
    payoutBatchSize: smallint("payout_batch_size"),
    // Label only; never part of Terms.
    equityDiscussion: boolean("equity_discussion").notNull().default(false),
    proofLinks: jsonb("proof_links").$type<unknown[]>().notNull().default([]),
    usesPromoCodes: boolean("uses_promo_codes").notNull().default(false),
    couponText: text("coupon_text"),
    isFeatured: boolean("is_featured").notNull().default(false),
    featuredUntil: tstz("featured_until"),
    // Required when Terms has a customer or revenue ladder (D-17); enforced in validateTerms.
    commercialSource: text("commercial_source"),
    // v1.2
    productState: text("product_state"),
    knownLimitations: text("known_limitations"),
    accountType: text("account_type").notNull().default("creator_own"),
    // Default 14 by the data model; the PRD also says 7 in places (OQ-12).
    paymentDueDays: smallint("payment_due_days").notNull().default(14),
    rightsDetail: jsonb("rights_detail").$type<Record<string, unknown>>().notNull().default({}),
    // Five fit-check answers. Advisory only.
    fitAnswers: jsonb("fit_answers").$type<Record<string, unknown>>(),
    publishAuthorityAckAt: tstz("publish_authority_ack_at"),
  },
  (t) => [
    index("offers_live").on(t.status, t.listingEndsAt),
    // R3 (ADR-004): eleven columns are nullable while the offer is a draft and required once it is
    // anything else (pending_payment included). Per-column CHECKs pass on NULL, so only this one
    // enforces completeness. Content validity (validateTerms, title length) is the publish
    // transition's job.
    check(
      "offers_published_complete_check",
      sql`${t.status} = 'draft' or (
        ${t.title} is not null and ${t.productUrl} is not null and ${t.objective} is not null
        and ${t.deliverableType} is not null and ${t.audienceProblem} is not null
        and ${t.mustShow} is not null and ${t.noGo} is not null and ${t.platforms} is not null
        and ${t.usageRights} is not null and ${t.terms} is not null and ${t.slotsTotal} is not null
      )`,
    ),
    check("offers_status_check", inList(t.status, OFFER_STATUSES)),
    check("offers_title_length_check", sql`char_length(${t.title}) between 5 and 100`),
    check("offers_objective_check", inList(t.objective, OBJECTIVES)),
    check("offers_deliverable_type_check", inList(t.deliverableType, DELIVERABLE_TYPES)),
    check("offers_audience_problem_length_check", sql`char_length(${t.audienceProblem}) <= 600`),
    check("offers_must_show_length_check", sql`char_length(${t.mustShow}) <= 400`),
    check("offers_no_go_length_check", sql`char_length(${t.noGo}) <= 400`),
    check("offers_angle_cards_check", sql`jsonb_array_length(${t.angleCards}) <= 3`),
    check("offers_platforms_check", sql`cardinality(${t.platforms}) >= 1`),
    check("offers_measurement_days_check", inList(t.measurementDays, MEASUREMENT_DAY_OPTIONS)),
    check("offers_attribution_days_check", inList(t.attributionDays, MEASUREMENT_DAY_OPTIONS)),
    check("offers_slots_total_check", sql`${t.slotsTotal} between 1 and 10`),
    check("offers_slots_filled_check", sql`${t.slotsFilled} between 0 and 10`),
    check("offers_slots_filled_le_total_check", sql`${t.slotsFilled} <= ${t.slotsTotal}`),
    check("offers_disclosure_required_check", sql`${t.disclosureRequired}`),
    check("offers_link_mode_check", inList(t.linkMode, LINK_MODES)),
    check("offers_wrapper_headline_length_check", sql`char_length(${t.wrapperHeadline}) <= 120`),
    check(
      "offers_wrapper_subheadline_length_check",
      sql`char_length(${t.wrapperSubheadline}) <= 120`,
    ),
    check("offers_cta_label_length_check", sql`char_length(${t.ctaLabel}) <= 24`),
    check("offers_suggested_cta_length_check", sql`char_length(${t.suggestedCta}) <= 160`),
    check("offers_payout_schedule_check", inList(t.payoutSchedule, PAYOUT_SCHEDULES)),
    check("offers_payout_batch_size_check", sql`${t.payoutBatchSize} between 2 and 10`),
    check("offers_proof_links_check", sql`jsonb_array_length(${t.proofLinks}) <= 8`),
    check("offers_coupon_text_length_check", sql`char_length(${t.couponText}) <= 80`),
    check("offers_commercial_source_check", inList(t.commercialSource, COMMERCIAL_SOURCES)),
    check("offers_product_state_check", inList(t.productState, PRODUCT_STATES)),
    check("offers_known_limitations_length_check", sql`char_length(${t.knownLimitations}) <= 400`),
    check("offers_account_type_check", inList(t.accountType, ACCOUNT_TYPES)),
    check("offers_payment_due_days_check", inList(t.paymentDueDays, PAYMENT_DUE_DAY_OPTIONS)),
  ],
);

export const offerPayments = pgTable(
  "offer_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id),
    polarCheckoutId: text("polar_checkout_id").unique(),
    polarOrderId: text("polar_order_id").unique(),
    // Expected 3900 (C-02). The PRD gives no CHECK (OQ-40).
    amountCents: cents("amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    status: text("status").notNull(),
    paidAt: tstz("paid_at"),
    createdAt: createdAt(),
  },
  (t) => [check("offer_payments_status_check", inList(t.status, OFFER_PAYMENT_STATUSES))],
);
