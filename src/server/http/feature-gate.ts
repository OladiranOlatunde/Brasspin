import { isFeatureEnabled, type FeatureName } from "@/config/feature-flags";
import { errorResponse, newRequestId } from "@/server/http/error-response";

// A route behind a feature flag answers 404 while the flag is off, the same answer as a path that
// does not exist, and before it touches the session, the database or the request body. Call it
// first in the route file: `const off = featureGate("board"); if (off) return off;`
export function featureGate(feature: FeatureName, source: Record<string, string | undefined> = process.env): Response | null {
  if (isFeatureEnabled(feature, source)) return null;
  return errorResponse({ code: "not_found", message: "Not found.", requestId: newRequestId() });
}
