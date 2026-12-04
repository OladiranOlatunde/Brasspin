// Mirrors PRD section 10.3 until backend adds src/config/constants.ts (the frontend lane cannot edit it).
// Replace this file with imports from there. The server enforces every one of these again.
export const OFFER_LIMITS = {
  MIN_BASE_CENTS: 2500, // C-16
  MAX_TOTAL_CAP_CENTS: 1_000_000, // C-17
  MAX_SLOTS_PER_OFFER: 10, // C-14
  MIN_DEADLINE_LEAD_DAYS: 3, // C-35
  MAX_DELIVERABLES_PER_DEAL: 30, // C-18
  UI_SOFT_DELIVERABLE_CAP: 5, // FES-001 section 15.3, Section 3
  DEFAULT_PAYMENT_DAYS: 7, // FES-001 section 15.3, Section 4 (PRD default)
  DRAFT_AUTOSAVE_IDLE_MS: 5000, // FES-001 section 15.2
  DRAFT_LOCAL_DEBOUNCE_MS: 500, // FES-001 section 10.3
} as const;

// FES-001 section 15.3. The PRD allows other lengths (OQ-10); FES-001 governs UI.
export const TEXT_LIMITS = {
  PITCH_MIN: 10,
  PITCH_MAX: 140,
  AUDIENCE_MIN: 20,
  AUDIENCE_MAX: 400,
  MUST_MAX: 200,
  FORMAT_MAX: 60,
} as const;
