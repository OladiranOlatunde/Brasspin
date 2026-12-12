import {
  OUTBOX_BACKOFF_BASE_MS,
  OUTBOX_BACKOFF_FACTOR,
  OUTBOX_BACKOFF_JITTER,
  OUTBOX_BACKOFF_MAX_MS,
} from "@/config/constants";

// Pure helpers for the outbox sender: the retry delay and the UTC day boundaries.

// Delay before the next attempt after `failedAttempts` failures (1 for the first failure).
// base * factor^(n-1), capped at the maximum, then scaled by 1 +- jitter. `random` is in [0, 1).
export function backoffDelayMs(failedAttempts: number, random: number): number {
  const n = Math.max(1, Math.floor(failedAttempts));
  const raw = Math.min(OUTBOX_BACKOFF_MAX_MS, OUTBOX_BACKOFF_BASE_MS * OUTBOX_BACKOFF_FACTOR ** (n - 1));
  const scale = 1 + OUTBOX_BACKOFF_JITTER * (2 * Math.min(Math.max(random, 0), 1) - 1);
  return Math.round(raw * scale);
}

// 00:00 UTC of the day that contains `now`.
export function utcDayStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// 00:00 UTC of the next day: where deferred rows are moved to.
export function nextUtcDayStart(now: Date): Date {
  return new Date(utcDayStart(now).getTime() + 24 * 60 * 60 * 1000);
}
