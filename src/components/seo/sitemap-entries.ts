import { isPathEnabled, type FeatureFlags } from "@/config/feature-flags";

// Public pages a search engine may be told about. Sample offers are not listed: they are not real
// offers. Each path goes through the feature flags, so with BOARD_ENABLED off the board is not in the
// sitemap and nothing points at a page that answers 404 (founder decision 2, 5 Dec).
export const SITEMAP_PATHS: readonly string[] = ["/", "/offers"];

export type SitemapEntry = { url: string };

export function sitemapEntries(origin: string, flags: FeatureFlags): SitemapEntry[] {
  return SITEMAP_PATHS.filter((path) => isPathEnabled(path, flags)).map((path) => ({ url: `${origin}${path === "/" ? "" : path}` }));
}
