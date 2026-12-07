// The limiter without any crypto import, so the Edge middleware can use it. Node code uses
// consumeLimit in limiter.ts, which supplies the Node key derivation.
import type { RateLimitStore } from "@/server/rate-limit/store";
import { retryAfterSeconds, windowFor } from "@/server/rate-limit/window";

// One fixed-window counter check (ADR-016). Pure apart from the injected store and clock.
// The increment is atomic in the store, so concurrent requests cannot both read a stale count.

export type LimitRequest = {
  // Namespace for the counter key, for example `signin_email` or `api_ip`.
  scope: string;
  // What is being counted, for example a lower-cased email or an address. Never stored raw.
  value: string;
  limit: number;
  windowMs: number;
};

export type LimitDecision =
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSeconds: number };

export type CoreLimiterDeps = {
  store: RateLimitStore;
  secret: string;
  now: () => Date;
  // Counter rows older than this are deleted. The longest window is a day, so two days is
  // enough for any window to close.
  retentionMs: number;
  // How the counter key is derived: `counterKey` (Node crypto) or `counterKeyWeb` (Web Crypto, for
  // the Edge middleware). Required here so this module never imports node:crypto.
  deriveKey: (secret: string, scope: string, value: string) => string | Promise<string>;
  // Purge failures are housekeeping failures and must not block the caller, but they are
  // reported rather than silently dropped.
  onPurgeError: (error: unknown) => void;
};

export async function consumeLimitCore(deps: CoreLimiterDeps, request: LimitRequest): Promise<LimitDecision> {
  if (request.limit <= 0) throw new RangeError("rate limit must be positive");

  const now = deps.now();
  const window = windowFor(now, request.windowMs);
  const key = await deps.deriveKey(deps.secret, request.scope, request.value);
  const { count, created } = await deps.store.increment(key, window.start);

  if (created) {
    try {
      await deps.store.purgeBefore(new Date(now.getTime() - deps.retentionMs));
    } catch (error) {
      deps.onPurgeError(error);
    }
  }

  if (count > request.limit) {
    return { allowed: false, retryAfterSeconds: retryAfterSeconds(now, window.end) };
  }
  return { allowed: true, remaining: Math.max(0, request.limit - count) };
}
