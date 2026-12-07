// PRD section 10.5.4. These are the only deliverable states; none is added here.
export const DELIVERABLE_STATES = [
  "pending",
  "draft_submitted",
  "changes_requested",
  "draft_approved",
  "posted",
  "approved",
  "fix_requested",
  "rejected",
  "lapsed",
] as const;
export type DeliverableState = (typeof DELIVERABLE_STATES)[number];

// PRD US-06: a post is logged against a platform. The same five the post endpoint knows.
export const POST_PLATFORMS = ["youtube", "tiktok", "instagram", "x", "other"] as const;
export type PostPlatform = (typeof POST_PLATFORMS)[number];

// US-09: where the numbers for a posted deliverable stand once its measurement window has ended.
export const EVIDENCE_STATES = [
  "window_open", // still measuring
  "api_verified", // read from the platform's API
  "api_retrying", // the API failed; retrying hourly for 24 hours
  "creator_may_add", // the retries are over; the creator may add numbers
  "needs_creator_numbers", // not an API platform: the creator is asked for views and screenshots
  "private_video", // not publicly visible: the creator-reported path, with evidence
  "creator_submitted", // sent, waiting for the founder to accept or exclude
] as const;
export type EvidenceState = (typeof EVIDENCE_STATES)[number];

// What the YouTube post check last saw (founder decision 3, 5 Dec). Only YouTube posts are ever checked, and the check
// says whether the post is live, never how many views it has. Every other platform is creator-reported.
export type LiveCheck = { status: "live" | "not_live" | "unknown"; checkedOn: string }; // checkedOn: YYYY-MM-DD

export type LoggedPost = { url: string; platform: PostPlatform; postedOn: string; liveCheck?: LiveCheck }; // postedOn: YYYY-MM-DD

export type DeliverableEvidence = {
  state: EvidenceState;
  views?: number; // creator-reported only; no view count is ever read from a platform
  fileCount?: number; // screenshots sent
  windowEndsOn?: string; // YYYY-MM-DD
  submittedOn?: string; // YYYY-MM-DD; starts the founder's 3-day decision window
};

export type Deliverable = {
  n: number; // 1-based position in the deal, used in the URL
  format: string;
  dueOn: string; // YYYY-MM-DD
  mustShow: string;
  mustAvoid: string;
  disclosureRequired: boolean;
  requireDraft: boolean;
  platformsAllowed: readonly PostPlatform[];
  trackingCode: string;
  state: DeliverableState;
  draftLink?: string;
  founderNote?: string; // the note on a change request or a fix request
  fixDueOn?: string; // YYYY-MM-DD, when a fix was requested
  posts: readonly LoggedPost[];
  evidence?: DeliverableEvidence;
};

export type DealDeliverables = {
  dealId: string;
  startupName: string;
  offerTitle: string;
  deliverables: readonly Deliverable[];
};
