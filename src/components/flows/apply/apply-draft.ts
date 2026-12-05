import { OFFER_PLATFORMS, type OfferPlatform } from "@/components/offers/offer-types";

// Values follow PRD US-04 and the application endpoint's schema. FES-001 words the choices.
export const USES_PRODUCT_ANSWERS = ["yes", "tried", "no"] as const;
export type UsesProduct = (typeof USES_PRODUCT_ANSWERS)[number];

export const PLATFORMS = OFFER_PLATFORMS;
export type Platform = OfferPlatform;

// Creator-reported. Never a score and never used in matching (PRD US-04).
export const ACTIVE_DEAL_BANDS = ["0-2", "3-5", "6+"] as const;
export type ActiveDealBand = (typeof ACTIVE_DEAL_BANDS)[number];

export type ApplyDraft = {
  pitch: string;
  // null is the API value for "my own"; numbered picks map to the offer's angle cards.
  angleIndex: number | null;
  angleChosen: boolean;
  usesProduct: UsesProduct | null;
  usesNote: string;
  platform: Platform | null;
  handle: string;
  workLinks: string[]; // one input per row; blank rows are ignored when sending
  formats: string[];
  audienceCountries: string[];
  activeDeals: ActiveDealBand | null;
  comprehensionNote: string;
  displayName: string; // asked on a creator's first application only
  termsAccepted: boolean;
  adultAttested: boolean; // asked on a creator's first application only
};

export const INITIAL_APPLY_DRAFT: ApplyDraft = {
  pitch: "",
  angleIndex: null,
  angleChosen: false,
  usesProduct: null,
  usesNote: "",
  platform: null,
  handle: "",
  workLinks: [""],
  formats: [],
  audienceCountries: [],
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
  "angle",
  "platform",
  "handle",
  "usesProduct",
  "usesNote",
  "workLinks",
  "formats",
  "audienceCountries",
  "comprehensionNote",
  "terms",
  "adult",
] as const;
export type ApplyField = (typeof APPLY_FIELD_ORDER)[number];
