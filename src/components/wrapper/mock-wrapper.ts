import type { PublishedWrapper, WrapperData } from "./wrapper-types";

// Typed samples until Backend ships the wrapper data. Every creator and startup is invented. Nothing here is real.
const CODE = "dana-northwind-notes";

const PUBLISHED: PublishedWrapper = {
  state: "published",
  code: CODE,
  creator: { displayName: "Dana Okoye", avatarSrc: null, verification: "youtube_verified" },
  startup: { name: "Northwind Notes" },
  hook: "I stopped losing decisions after calls.",
  subheadline: "Northwind Notes turns a meeting recording into a short list of actions.",
  demo: { kind: "video", posterSrc: null, embedUrl: "https://www.youtube-nocookie.com/embed/sample" },
  promo: { code: "DANA20", offerText: "20% off for 3 months" },
  ctaLabel: "Try it",
  ctaHref: `/try/${CODE}/go`,
  destination: "reachable",
  ogImageSrc: null,
  reportAction: `/try/${CODE}/report`,
  preview: true,
};

export const MOCK_WRAPPERS = {
  published: PUBLISHED,
  "self-reported": {
    ...PUBLISHED,
    creator: { displayName: "Ben Ortega", avatarSrc: null, verification: "self_reported" },
  },
  screenshots: {
    ...PUBLISHED,
    demo: {
      kind: "screenshots",
      images: [
        { src: "/sample/one.png", alt: "The action list after a recording" },
        { src: "/sample/two.png", alt: "The share menu" },
      ],
    },
  },
  "no-code-no-demo": { ...PUBLISHED, promo: null, demo: null },
  "demo-blocked": {
    ...PUBLISHED,
    demo: { kind: "video", posterSrc: null, embedUrl: "https://video.example/not-allowlisted" },
  },
  unavailable: { ...PUBLISHED, destination: "unavailable" },
  ended: { state: "ended", code: CODE, startup: { name: "Northwind Notes", homeUrl: "https://northwind.example" } },
  paused: { state: "paused", code: CODE, startup: { name: "Northwind Notes", homeUrl: "https://northwind.example" } },
  revoked: { state: "revoked", code: CODE, startup: { name: "Northwind Notes", homeUrl: "https://northwind.example" } },
  unknown: { state: "unknown" },
} as const satisfies Record<string, WrapperData>;

export type MockWrapperName = keyof typeof MOCK_WRAPPERS;

export function findMockWrapper(name: string): WrapperData | null {
  return Object.hasOwn(MOCK_WRAPPERS, name) ? MOCK_WRAPPERS[name as MockWrapperName] : null;
}
