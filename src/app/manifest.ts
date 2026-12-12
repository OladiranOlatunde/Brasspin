import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";
import { isFeatureEnabled } from "@/config/feature-flags";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: BRAND.name,
    short_name: BRAND.name,
    description: "A clear record for creator deals.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBFAF7",
    theme_color: "#FBFAF7",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      ...(isFeatureEnabled("board")
        ? [{ name: "Browse offers", url: "/offers?source=shortcut", icons: [{ src: "/icons/shortcut-browse.png", sizes: "96x96", type: "image/png" }] }]
        : []),
      { name: "My deals", url: "/creator/deals?source=shortcut" },
    ],
  };
}
