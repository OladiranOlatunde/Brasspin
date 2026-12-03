// FES-001 section 12.4: one "next thing" card, then a quiet list of at most five more.
export const DASHBOARD_LIMITS = {
  OTHER_TASKS_MAX: 5,
  URGENT_WINDOW_DAYS: 2, // "deadline within 48 h"; dates carry no time, so this is two calendar days
} as const;
