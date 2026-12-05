// Mirrors PRD values until backend adds them to src/config/constants.ts (the frontend lane cannot edit it).
// The server enforces every one of these again. Lengths count code points, as the server does.
export const APPLY_LIMITS = {
  PITCH_MAX: 500, // PRD US-04 ("why I'm a fit (max 500 chars)")
  NOTE_MAX: 200, // PRD 10.4.2 applications.uses_note
  COMPREHENSION_MAX: 200, // PRD US-04 ("In one sentence"), never scored
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 60,
  WORK_LINKS_MAX: 5, // not in the PRD; the application endpoint's own bound (MAX_WORK_LINKS)
  LINK_MAX: 2000,
  HANDLE_MAX: 64,
  FORMATS_MAX: 10,
  FORMAT_MAX: 40,
  AUDIENCE_COUNTRIES_MAX: 3,
  CONFIRM_HOURS: 72, // C-53: how long the creator has to confirm the terms (R22)
  AUTO_CLOSE_DAYS: 7, // C-05, shown in cr.sent.body
  SIMILAR_OFFERS: 3, // FES-001 section 17.2, declined and closed copy
} as const;
