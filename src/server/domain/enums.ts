// Allowed values for every PRD enum (text + CHECK) column.
// Pure constants: no I/O, no framework imports. The Drizzle schema and the
// state machines both read from here so the two can never drift.
// Source: PRD 10.4.2, 10.4.4 (v1.1), 10.4.5 (v1.2); docs/architecture/data-model.md.

export const USER_STATUSES = ["active", "suspended"] as const;

export const SOCIAL_PLATFORMS = ["youtube", "tiktok", "instagram", "x"] as const;
export const POST_PLATFORMS = ["youtube", "tiktok", "instagram", "x", "other"] as const;
export const SOCIAL_VERIFICATIONS = ["self_reported", "code_verified", "oauth_verified"] as const;
export const MEDIAN_VIEWS_SOURCES = ["youtube_api", "creator_reported"] as const;

export const ACTIVE_DEALS_BANDS = ["0-2", "3-5", "6+"] as const;

export const OFFER_STATUSES = [
  "draft",
  "pending_payment",
  "live",
  "paused",
  "filled",
  "expired",
  "closed",
] as const;
export const OBJECTIVES = ["signups", "trials", "purchases", "ugc_assets", "traffic"] as const;
export const DELIVERABLE_TYPES = [
  "ugc_production",
  "sponsored_distribution",
  "affiliate",
  "hybrid",
] as const;
export const LINK_MODES = ["wrapper", "direct"] as const;
export const PAYOUT_SCHEDULES = ["on_completion", "batch"] as const;
export const COMMERCIAL_SOURCES = ["stripe", "server"] as const;
export const PRODUCT_STATES = ["live", "beta", "waitlist", "limited"] as const;
export const ACCOUNT_TYPES = ["creator_own", "dedicated", "series"] as const;
export const MEASUREMENT_DAY_OPTIONS = [7, 14, 30] as const;
export const PAYMENT_DUE_DAY_OPTIONS = [7, 14, 30] as const;

export const OFFER_PAYMENT_STATUSES = ["created", "paid", "refunded", "failed"] as const;

export const APPLICATION_STATUSES = [
  "submitted",
  "accepted",
  "declined",
  "withdrawn",
  "auto_closed",
] as const;
export const USES_PRODUCT_ANSWERS = ["yes", "no", "tried"] as const;

export const DEAL_STATUSES = [
  "invited",
  "awaiting_confirmation",
  "expired_unconfirmed",
  "active",
  "measuring",
  "awaiting_founder_review",
  "statement_issued",
  "paid_marked",
  "completed",
  "completed_unacknowledged",
  "disputed",
  "cancelled",
  "lapsed",
] as const;

export const DELIVERABLE_STATUSES = [
  "pending",
  "draft_submitted",
  "changes_requested",
  "draft_approved",
  "posted",
  "fix_requested",
  "approved",
  "rejected",
  "lapsed",
  "cancelled",
] as const;

// What the YouTube check last found for a logged post. `unknown`: YouTube could not be asked, or the
// link is not a video.
export const POST_LIVE_STATUSES = ["live", "not_live", "unknown"] as const;

// An invite is created `pending`; every other status is final.
export const INVITE_STATUSES = ["pending", "accepted", "declined", "revoked", "expired"] as const;

export const CLICK_UA_CLASSES = ["browser", "bot", "preview", "unknown"] as const;
export const CLICK_KINDS = [
  "view",
  "video_play",
  "coupon_copied",
  "outbound_click",
  "direct_click",
] as const;

export const CONVERSION_EVENT_TYPES = ["signup", "trial", "purchase", "verify", "ping"] as const;
export const CONVERSION_SOURCES = ["pixel", "server"] as const;

export const METRIC_SOURCES = ["api", "creator_reported"] as const;
export const METRIC_VERIFICATIONS = ["verified", "creator_reported"] as const;

export const PAYMENT_CONFIRMATION_KINDS = [
  "founder_marked_paid",
  "creator_acknowledged",
  "creator_disputed",
  "auto_unacknowledged",
] as const;

export const RELIABILITY_SUBJECT_TYPES = ["creator", "founder"] as const;
export const RELIABILITY_EVENT_KINDS = [
  "missed_deadline",
  "cancelled_after_accept",
  "no_response_7d",
  "payment_overdue",
  "dispute_raised",
  "completed_on_time",
  "completed_late",
] as const;

export const OUTBOX_STATUSES = ["queued", "sent", "failed", "suppressed"] as const;

export const INTEGRITY_SEVERITIES = ["low", "medium", "high"] as const;
export const INTEGRITY_FLAG_STATUSES = ["open", "cleared", "confirmed"] as const;

export const AUDIT_ACTOR_KINDS = ["user", "system", "operator"] as const;

export const STRIPE_CONNECTION_STATUSES = ["active", "invalid", "revoked"] as const;
export const REVENUE_DISPLAYS = ["band", "exact"] as const;

export const PURCHASE_SOURCES = ["stripe", "server"] as const;
export const PURCHASE_STATUSES = [
  "qualifying",
  "verified",
  "refunded",
  "disputed",
  "excluded",
] as const;

export const BONUS_LADDERS = ["views", "customers", "revenue"] as const;
export const BONUS_UNLOCK_STATES = [
  "pending",
  "qualifying",
  "verified",
  "disputed",
  "payable",
  "paid",
] as const;

export const FEEDBACK_ROLES = ["founder", "creator"] as const;

export const DEADLINE_EXTENSION_STATUSES = [
  "requested",
  "granted",
  "declined",
  "auto_granted",
] as const;

// Named by PRD 10.4.5 and 9.3.2. The PRD gives these columns no CHECK, so the
// schema does not constrain them either (data-model.md section 7).
export const EVIDENCE_CLASSES = [
  "platform_verified",
  "server_verified",
  "brasspin_recorded",
  "instrumented_client_event",
  "creator_reported",
  "founder_reported",
  "creator_confirmed",
  "unverified",
] as const;

export type OfferStatus = (typeof OFFER_STATUSES)[number];
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type DealStatus = (typeof DEAL_STATUSES)[number];
export type PostPlatform = (typeof POST_PLATFORMS)[number];
export type PostLiveStatus = (typeof POST_LIVE_STATUSES)[number];
export type InviteStatus = (typeof INVITE_STATUSES)[number];
export type DeliverableStatus = (typeof DELIVERABLE_STATUSES)[number];

// ADR-035 (founder-approved): the two paid passes and their lifecycle.
export const PASS_KINDS = ["campaign", "founding_annual"] as const;
export type PassKind = (typeof PASS_KINDS)[number];
export const PASS_STATUSES = ["pending_payment", "active", "ended", "refunded", "failed"] as const;
export type PassStatus = (typeof PASS_STATUSES)[number];
