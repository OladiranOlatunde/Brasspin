import { EnvError, readAuthEnv } from "@/config/env";

// What the sign-in screens need to know about the existing AUTH_ENABLED flag (src/config/env.ts).
// "disabled" and "misconfigured" both show the same screen; the reason is never shown to a visitor.
export type SignInAvailability = "available" | "disabled" | "misconfigured";

export function signInAvailability(read: typeof readAuthEnv = readAuthEnv): SignInAvailability {
  try {
    return read().enabled ? "available" : "disabled";
  } catch (error) {
    if (error instanceof EnvError) return "misconfigured";
    throw error;
  }
}

// ---- Product feature flags (founder decision, 5 Dec 2026) ----
//
// BOARD_ENABLED        the public offer board: the offers list and offer pages anyone can browse.
// APPLICATIONS_ENABLED the application queue: creators applying, founders accepting or declining.
//
// Both default OFF. Only the exact text "true" turns one on: anything else (unset, empty, "1",
// "TRUE", a typo) leaves it off, so a bad value hides a feature instead of exposing it. Nothing
// behind a flag is deleted; the flag only decides whether its routes answer. Read per request,
// never at import, so `next build` needs neither.

type FlagSource = Record<string, string | undefined>;

export type FeatureFlags = { boardEnabled: boolean; applicationsEnabled: boolean };
export type FeatureName = "board" | "applications";

// A value that is neither empty, "true" nor "false" leaves the feature off and is reported once
// per read, naming the variable and never its value (ADR-036 section 2.1).
function readFlag(name: string, raw: string | undefined, warn: (variable: string) => void): boolean {
  const value = raw?.trim();
  if (value === "true") return true;
  if (value !== undefined && value !== "" && value !== "false") warn(name);
  return false;
}

const warnInvalid = (variable: string) => console.warn(JSON.stringify({ event: "feature_flag.invalid_value", variable }));

export function readFeatureFlags(source: FlagSource = process.env, warn: (variable: string) => void = warnInvalid): FeatureFlags {
  return {
    boardEnabled: readFlag("BOARD_ENABLED", source.BOARD_ENABLED, warn),
    applicationsEnabled: readFlag("APPLICATIONS_ENABLED", source.APPLICATIONS_ENABLED, warn),
  };
}

export function isFeatureEnabled(feature: FeatureName, source: FlagSource = process.env): boolean {
  const flags = readFeatureFlags(source, () => {});
  return feature === "board" ? flags.boardEnabled : flags.applicationsEnabled;
}

// The pages and API paths each flag hides, for navigation, sitemap and route guards to share, so
// no one keeps a second list. A pattern ends in `*` to match the rest of a path. API routes that
// share a path across methods are gated in the route file instead: `GET /api/v1/offers` (the board
// list) is behind `board`, while `POST /api/v1/offers` (a founder creating an offer) is not.
export const FLAGGED_PATHS: Readonly<Record<FeatureName, readonly string[]>> = {
  board: ["/offers", "/offers/*"],
  applications: ["/offers/*/apply", "/api/v1/offers/*/applications", "/api/v1/applications/*", "/founder/applications*"],
};

function matches(pattern: string, pathname: string): boolean {
  const regex = new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}/?$`);
  return regex.test(pathname);
}

// True when the path is reachable under these flags. A path under no flag is always reachable.
// `/offers/{slug}/apply` belongs to applications only; `/offers/{slug}` belongs to the board.
export function isPathEnabled(pathname: string, flags: FeatureFlags = readFeatureFlags()): boolean {
  const hidden = (feature: FeatureName) => FLAGGED_PATHS[feature].some((pattern) => matches(pattern, pathname));
  if (hidden("applications") && !flags.applicationsEnabled) return false;
  // The apply page sits under /offers/*, but it is the applications flag that decides it.
  if (hidden("board") && !hidden("applications") && !flags.boardEnabled) return false;
  return true;
}

// For a sitemap or nav builder: keep only the entries that are reachable.
export function filterEnabledPaths<T extends { href: string }>(entries: readonly T[], flags: FeatureFlags = readFeatureFlags()): T[] {
  return entries.filter((entry) => isPathEnabled(entry.href, flags));
}

// The pass checkout gate (founder ruling: the buy button stays closed until the founder opens it, D-29). It opens only
// when all three are set: PASS_CHECKOUT_ENABLED is exactly "true", and the approved seller name and refund address are
// given. Without the seller and refund terms a visitor could be asked to pay before reading them, so a missing one
// keeps it shut. The refund address is an https address or a path on this site. Read per request, never at import.
export type CheckoutGate = { sellerName: string; refundHref: string };

const SELLER_NAME_MAX = 120;

export function readCheckoutGate(source: FlagSource = process.env): CheckoutGate | null {
  if (source.PASS_CHECKOUT_ENABLED !== "true") return null;
  const sellerName = (source.PASS_SELLER_NAME ?? "").trim();
  const refundHref = (source.PASS_REFUND_URL ?? "").trim();
  if (sellerName === "" || sellerName.length > SELLER_NAME_MAX) return null;
  const sitePath = refundHref.startsWith("/") && !refundHref.startsWith("//") && !refundHref.includes("\\");
  let https = false;
  try {
    https = new URL(refundHref).protocol === "https:";
  } catch {
    https = false;
  }
  return sitePath || https ? { sellerName, refundHref } : null;
}
