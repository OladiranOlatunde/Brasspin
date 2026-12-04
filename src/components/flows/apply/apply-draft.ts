// Values follow PRD US-04 and the application endpoint's schema. FES-001 words the choices.
export const USES_PRODUCT_ANSWERS = ["yes", "tried", "no"] as const;
export type UsesProduct = (typeof USES_PRODUCT_ANSWERS)[number];

export const PLATFORMS = ["youtube", "tiktok", "instagram", "x"] as const;
export type Platform = (typeof PLATFORMS)[number];

// Creator-reported. Never a score and never used in matching (PRD US-04).
export const ACTIVE_DEAL_BANDS = ["0-2", "3-5", "6+"] as const;
export type ActiveDealBand = (typeof ACTIVE_DEAL_BANDS)[number];

export type ApplyDraft = {
  pitch: string;
  usesProduct: UsesProduct | null;
  usesNote: string;
  platform: Platform | null;
  workLinks: string[]; // one input per row; blank rows are ignored when sending
  activeDeals: ActiveDealBand | null;
  comprehensionNote: string;
  displayName: string; // asked on a creator's first application only
  termsAccepted: boolean;
  adultAttested: boolean; // asked on a creator's first application only
};

export const INITIAL_APPLY_DRAFT: ApplyDraft = {
  pitch: "",
  usesProduct: null,
  usesNote: "",
  platform: null,
  workLinks: [""],
  activeDeals: null,
  comprehensionNote: "",
  displayName: "",
  termsAccepted: false,
  adultAttested: false,
};

// Screen order, which is also the order focus moves to the first error.
export const APPLY_FIELD_ORDER = [
  "displayName",
  "pitch",
  "platform",
  "usesProduct",
  "usesNote",
  "workLinks",
  "comprehensionNote",
  "terms",
  "adult",
] as const;
export type ApplyField = (typeof APPLY_FIELD_ORDER)[number];
