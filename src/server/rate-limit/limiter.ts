import { counterKey } from "@/server/rate-limit/key";
import { consumeLimitCore, type CoreLimiterDeps, type LimitDecision, type LimitRequest } from "@/server/rate-limit/limiter-core";

// One fixed-window counter check (ADR-016) with the Node key derivation. The logic is in
// limiter-core.ts; the Edge middleware uses that directly with Web Crypto.
export type { LimitDecision, LimitRequest };
export type LimiterDeps = Omit<CoreLimiterDeps, "deriveKey">;

export function consumeLimit(deps: LimiterDeps, request: LimitRequest): Promise<LimitDecision> {
  return consumeLimitCore({ ...deps, deriveKey: counterKey }, request);
}
