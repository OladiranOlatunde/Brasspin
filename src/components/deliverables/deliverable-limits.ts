// Mirrors PRD values until backend adds them to src/config/constants.ts (the frontend lane cannot edit it).
// The server enforces every one of these again.
export const DELIVERABLE_LIMITS = {
  AUTO_APPROVE_DAYS: 3, // PRD US-06: a post is approved on its own after 3 days of silence
  FIX_RESUBMIT_DAYS: 3, // PRD US-06: after a fix request the creator has 3 days to resubmit
  FOUNDER_DECISION_DAYS: 3, // PRD US-09: the founder has 3 days to accept or exclude creator-reported numbers
  API_RETRY_HOURS: 24, // PRD US-09: the YouTube job retries hourly for 24 hours
  MAX_FILES: 5, // C-19
  MAX_FILE_BYTES: 5 * 1024 * 1024, // C-19: 5 MB
  FILE_TYPES: ["image/png", "image/jpeg", "image/webp"], // C-19
  MAX_VIEWS_DIGITS: 12,
  LINK_MAX: 2000,
} as const;
