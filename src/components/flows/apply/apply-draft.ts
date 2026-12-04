// FES-001 section 17.2 uses "Used it / Tried the demo / Not yet"; PRD US-04 says "yes / no / tried it".
// The stored values are backend's call. These three follow the screen and are flagged in the PR.
export const PRODUCT_USES = ["used", "tried", "not_yet"] as const;
export type ProductUse = (typeof PRODUCT_USES)[number];

// Creator-reported bucket. Never a score and never used in matching (FES-001 section 17.2).
export const BRAND_DEAL_BUCKETS = ["low", "mid", "high"] as const;
export type BrandDealBucket = (typeof BRAND_DEAL_BUCKETS)[number];

export type ApplyDraft = {
  angle: string;
  productUse: ProductUse | null;
  link: string;
  brandDeals: BrandDealBucket | null;
  termsAccepted: boolean;
};

export const INITIAL_APPLY_DRAFT: ApplyDraft = {
  angle: "",
  productUse: null,
  link: "",
  brandDeals: null,
  termsAccepted: false,
};

export type ApplyField = "angle" | "productUse" | "link" | "terms";

export const APPLY_FIELD_ORDER: readonly ApplyField[] = ["angle", "productUse", "link", "terms"];
