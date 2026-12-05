// Fixed-window arithmetic for the Postgres counter (ADR-016). Pure: no clock, no I/O.
// A window is aligned to the epoch, so every request in the same hour, minute or day maps to
// the same `window_start` and the same counter row.

export type Window = { start: Date; end: Date };

export function windowFor(now: Date, durationMs: number): Window {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new RangeError("window duration must be a positive number of milliseconds");
  }
  const startMs = Math.floor(now.getTime() / durationMs) * durationMs;
  return { start: new Date(startMs), end: new Date(startMs + durationMs) };
}

// Seconds until the window ends, never less than 1, for the `Retry-After` header (RFC 9110
// allows either a date or a number of seconds; a number is simpler and unambiguous).
export function retryAfterSeconds(now: Date, end: Date): number {
  return Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000));
}
