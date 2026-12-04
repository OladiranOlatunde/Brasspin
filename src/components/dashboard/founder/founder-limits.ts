// Mirrors PRD values until backend adds them to src/config/constants.ts (the frontend lane cannot edit it).
export const FOUNDER_LIMITS = {
  APPLICATION_AUTO_CLOSE_DAYS: 7, // C-05: an application closes after 7 days with no founder action (PRD 10.5.2)
  REVIEW_AUTO_ISSUE_DAYS: 3, // PRD 10.5.3: awaiting_founder_review moves on after 3 days
} as const;
