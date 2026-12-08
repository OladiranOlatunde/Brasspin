import {
  APPLICATION_LIMIT_PER_USER_PER_DAY,
  RATE_LIMIT_APPLICATION_WINDOW_MS,
  RATE_LIMIT_RETENTION_HOURS,
} from "@/config/constants";
import { consumeLimit, type LimitDecision } from "@/server/rate-limit/limiter";
import type { RateLimitStore } from "@/server/rate-limit/store";

// "Application 20/day/user" (PRD 11.3, ADR-016). Counted per signed-in user in the shared
// Postgres counter, so it holds across serverless instances.

const HOUR_MS = 60 * 60 * 1000;

export type ApplyLimitDeps = {
  store: RateLimitStore;
  secret: string;
  now?: () => Date;
};

export type ApplyLimit = (userId: string) => Promise<LimitDecision>;

export function createApplyLimit(deps: ApplyLimitDeps): ApplyLimit {
  return (userId) =>
    consumeLimit(
      {
        store: deps.store,
        secret: deps.secret,
        now: deps.now ?? (() => new Date()),
        retentionMs: RATE_LIMIT_RETENTION_HOURS * HOUR_MS,
        onPurgeError: (error) => {
          const { name, code } = (error ?? {}) as { name?: string; code?: string };
          console.error(JSON.stringify({ event: "rate_limit.purge_failed", name, code }));
        },
      },
      {
        scope: "application_user",
        value: userId,
        limit: APPLICATION_LIMIT_PER_USER_PER_DAY,
        windowMs: RATE_LIMIT_APPLICATION_WINDOW_MS,
      },
    );
}
