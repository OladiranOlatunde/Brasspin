// AGENTS.md section 5: these are the only allowed values.
export const OBJECTIVES = ["signups", "trials", "purchases", "ugc_assets", "traffic"] as const;
export type Objective = (typeof OBJECTIVES)[number];

export const DELIVERABLE_TYPES = [
  "sponsored_distribution",
  "ugc_production",
  "hybrid",
  "affiliate",
] as const;
export type DeliverableType = (typeof DELIVERABLE_TYPES)[number];

export const USAGE_RIGHTS = ["none", "repost", "ads"] as const;
export type UsageRights = (typeof USAGE_RIGHTS)[number];

export type OfferDeliverable = {
  format: string;
  quantity: number;
  dueDate?: string; // YYYY-MM-DD when provided by the API
};

export type OfferStatus = "live" | "full" | "ended";
export const OFFER_PLATFORMS = ["youtube", "tiktok", "instagram", "x"] as const;
export type OfferPlatform = (typeof OFFER_PLATFORMS)[number];

// What a creator sees. One shape feeds the board card, the offer page and the builder preview.
// The nullable fields are unset only while a founder is still filling in the builder.
export type OfferView = {
  slug: string;
  startupName: string;
  pitch: string;
  payCents: number | null;
  slotsTotal: number;
  slotsLeft: number;
  objective: Objective | null;
  deliverableType: DeliverableType | null;
  deliverables: readonly OfferDeliverable[];
  platforms?: readonly OfferPlatform[];
  angleCards?: readonly string[];
  usageRights: UsageRights | null;
  audienceProblem: string;
  mustShow: string;
  mustAvoid: string;
  paymentDays?: number;
  status: OfferStatus;
};

export type OfferListItem = { offer: OfferView; publishedAt: string };
