import type { Metadata } from "next";
import { WRAPPER_COPY as copy } from "@/components/copy/wrapper";
import { isFirstPartyAsset } from "./wrapper-links";
import type { WrapperData } from "./wrapper-types";

// For `generateMetadata` of the /try/[code]/link page. A link page is never indexed (PRD 7.4.7), whatever its state. Shared
// links carry a title, a description and an image only when the offer has an approved first-party image (PRD 7.4.8).
export function wrapperMetadata(data: WrapperData): Metadata {
  const robots = { index: false, follow: false } as const;
  switch (data.state) {
    case "published": {
      const title = data.hook;
      const description = data.subheadline;
      const image = isFirstPartyAsset(data.ogImageSrc) ? [{ url: data.ogImageSrc }] : undefined;
      return {
        title,
        description,
        robots,
        referrer: "no-referrer",
        openGraph: { title, description, type: "website", images: image },
      };
    }
    case "ended":
      return { title: copy["wr.ended.title"], robots, referrer: "no-referrer" };
    case "paused":
      return { title: copy["wr.paused.title"], robots, referrer: "no-referrer" };
    case "revoked":
      return { title: copy["wr.revoked.title"], robots, referrer: "no-referrer" };
    case "unknown":
      return { title: copy["wr.unknown.title"], robots, referrer: "no-referrer" };
  }
}
