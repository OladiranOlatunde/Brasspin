// Mirrors PRD 10.3 (C-xx). Only constants a merged feature needs are here; add the rest
// as features need them. A value changes only with founder approval (FES-001 ER-09).

// C-01: founders whose first listing is free (Founding Partner).
export const FOUNDING_COHORT_SIZE = 30;

// C-02: USD cents.
export const LISTING_PRICE_CENTS = 3900;

// C-03
export const LISTING_DAYS = 30;

// C-14
export const MAX_SLOTS_PER_OFFER = 10;

// C-15
export const MAX_ANGLE_CARDS = 3;

// C-16: USD cents. The PRD adds "unless rev-share-only", a pay mode that is also a V1
// non-goal (OQ-26), so it is enforced for every offer.
export const MIN_BASE_CENTS = 2500;

// C-17: USD cents ($10,000).
export const MAX_TOTAL_CAP_CENTS = 1_000_000;

// C-18
export const MAX_DELIVERABLES_PER_DEAL = 30;

// C-24
export const MAGIC_LINK_TTL_MINUTES = 15;

// PRD 10.6.1: `?limit=20&cursor=...`. The PRD gives no maximum page size.
export const PAGE_SIZE_DEFAULT = 20;
export const PAGE_SIZE_MAX = 50;

// PRD F-01: "Session 30 days rolling". The PRD gives this no C-xx number.
export const SESSION_MAX_AGE_DAYS = 30;

// How often an active session's expiry is pushed forward (Auth.js `updateAge`).
// The PRD does not specify it; one day keeps writes low and still gives a 30-day rolling window.
export const SESSION_REFRESH_HOURS = 24;

// C-53: how long a creator has to confirm the frozen terms before the slot reopens.
export const TERMS_CONFIRM_HOURS = 72;

// Not in the PRD: bounds how many links a single application can carry. US-04 says "one or more links to my work".
export const MAX_WORK_LINKS = 5;
// "Top audience countries (up to 3)" on an application (PRD US-04); mirrors the CHECK on creators.
export const MAX_AUDIENCE_COUNTRIES = 3;
// "Formats I produce" is a multi-select; the PRD gives no cap. Assumed, so a request is bounded.
export const MAX_CREATOR_FORMATS = 10;

// C-20: a second open of the same link by the same visitor inside this window is not a unique click.
export const CLICK_DEDUPE_MINUTES = 30;
