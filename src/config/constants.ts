// Mirrors PRD 10.3 (C-xx). Only constants a merged feature needs are here; add the rest
// as features need them. A value changes only with founder approval (FES-001 ER-09).

// C-24
export const MAGIC_LINK_TTL_MINUTES = 15;

// PRD F-01: "Session 30 days rolling". The PRD gives this no C-xx number.
export const SESSION_MAX_AGE_DAYS = 30;

// How often an active session's expiry is pushed forward (Auth.js `updateAge`).
// The PRD does not specify it; one day keeps writes low and still gives a 30-day rolling window.
export const SESSION_REFRESH_HOURS = 24;
