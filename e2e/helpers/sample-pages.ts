/**
 * The sample-data pages that exist today, and the sample offers each one is wired to. Offers come from
 * src/components/offers/mock-offers.ts; the apply flow behaves one fixed way per slug (mock-applications.ts).
 * Nothing here needs a database, a session or AUTH_ENABLED: sign-in is off and the pages run in sample-data mode.
 */

export const OFFER = {
  live: "northwind-notes-launch-video",
  full: "quillstack-editor-demo",
  ended: "ferrous-ai-changelog-thread",
  alreadyApplied: "lumen-forms-short-clips",
  closesWhileWriting: "tidepool-dashboard-walkthrough",
  failsOnFirstSend: "pocketbook-cli-review",
} as const;

export interface SamplePage {
  name: string;
  path: string;
}

// ?sample= picks a dashboard state (src/components/dashboard/sample.ts). "error" is covered by its own flow test.
const DASHBOARDS = [
  "/founder/offers",
  "/founder/deals",
  "/founder/results",
  "/founder/settings",
  "/creator/deals",
  "/creator/earnings",
  "/creator/profile",
];
const SCENARIOS = ["busy", "waiting", "quiet", "first"];

export const SAMPLE_PAGES: SamplePage[] = [
  { name: "marketing home", path: "/" },
  { name: "board", path: "/offers" },
  { name: "offer, live", path: `/offers/${OFFER.live}` },
  { name: "offer, full", path: `/offers/${OFFER.full}` },
  { name: "offer, ended", path: `/offers/${OFFER.ended}` },
  { name: "offer not found", path: "/offers/no-such-offer" },
  { name: "apply, live", path: `/offers/${OFFER.live}/apply` },
  { name: "apply, already applied", path: `/offers/${OFFER.alreadyApplied}/apply` },
  { name: "apply, full", path: `/offers/${OFFER.full}/apply` },
  { name: "apply, ended", path: `/offers/${OFFER.ended}/apply` },
  { name: "offer builder", path: "/founder/offers/new" },
  { name: "sign-in, unavailable", path: "/sign-in" },
  ...DASHBOARDS.flatMap((path) => SCENARIOS.map((sample) => ({ name: `${path}, ${sample}`, path: `${path}?sample=${sample}` }))),
];
