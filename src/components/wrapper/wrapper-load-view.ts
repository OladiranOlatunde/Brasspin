import type { WrapperData } from "./wrapper-types";
import type { WrapperLoadResult } from "./load-wrapper";

// Adapts the Backend loader contract to the existing display model. The only extra field is the
// EC-36 UI status, which is supplied by the mock until a server-side availability signal exists.
export function wrapperViewData(result: WrapperLoadResult, code: string): WrapperData {
  if (result.kind === "not_found") return { state: "unknown" };
  if (result.kind === "direct") return { state: "unknown" };
  const { data } = result;
  if (data.state !== "published") {
    switch (data.state) {
      case "ended":
        return { state: "ended", code, startup: data.startup };
      case "paused":
        return { state: "paused", code, startup: data.startup };
      case "revoked":
        return { state: "revoked", code, startup: data.startup };
    }
  }
  const clickHref = `/try/${encodeURIComponent(code)}/go`;
  return {
    state: "published",
    code,
    creator: { ...data.creator, avatarSrc: null },
    startup: data.startup,
    hook: data.hook,
    subheadline: data.subheadline,
    demo: data.demoVideoUrl ? { kind: "video", posterSrc: null, embedUrl: data.demoVideoUrl } : null,
    promo: data.promo,
    ctaLabel: data.ctaLabel,
    // Do not expose or render a backend supplied destination. The CTA is always the click route.
    ctaHref: clickHref,
    destination: data.destinationStatus ?? "reachable",
    ogImageSrc: null,
    reportAction: `/try/${encodeURIComponent(code)}/report`,
    preview: false,
  };
}
