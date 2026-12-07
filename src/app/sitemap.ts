import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/components/seo/sitemap-entries";
import { readFeatureFlags } from "@/config/feature-flags";

// Flags are read per request, so a flag change shows up without a rebuild.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const raw = process.env.APP_ORIGIN;
  if (!raw) return [];
  try {
    return sitemapEntries(new URL(raw).origin, readFeatureFlags());
  } catch {
    // An unreadable origin gives an empty sitemap, never a guessed address.
    return [];
  }
}
