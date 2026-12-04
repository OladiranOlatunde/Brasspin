// Mirrors PRD values until backend adds them to src/config/constants.ts (the frontend lane cannot edit it).
// The server enforces every one of these again.
export const APPLY_LIMITS = {
  ANGLE_MIN: 20, // FES-001 section 17.2 ("20+ characters")
  ANGLE_MAX: 500, // PRD US-04 ("why I'm a fit (max 500 chars)")
  LINK_MAX: 2000,
  AUTO_CLOSE_DAYS: 7, // C-05, shown in cr.sent.body
  SIMILAR_OFFERS: 3, // FES-001 section 17.2, declined and closed copy
} as const;
