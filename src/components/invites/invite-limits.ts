// UX-only limits. The server checks them again (AGENTS.md section 4.4).
export const INVITE_LIMITS = {
  // Mirrors NOTE_MAX in src/server/domain/invite-input.ts, which is not exported.
  NOTE_MAX: 500,
  EMAIL_MAX: 254,
} as const;
