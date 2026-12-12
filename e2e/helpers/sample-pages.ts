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

// Review-aid states (src/app/preview): the pricing, creator invite and founder invite screens. They exist only outside
// production, like the link-page previews.
const PRICING_STATES = ["pilot", "ready", "annual-sold-out", "owned", "loading", "unknown", "error", "denied"];
const ACCEPT_STATES = ["signed-in", "signed-out", "sign-in-sent", "wrong-account", "accepted", "already-accepted", "declined", "closed", "expired-known", "revoked-known", "unavailable", "changed", "error", "load-failed", "needs-profile", "loading"];
const FOUNDER_INVITE_STATES = ["ready", "with-invites", "no-capacity", "empty-offer", "not-live", "load-failed", "loading", "denied"];
const RESULTS_STATES = ["ready", "winner", "no-signups", "measuring", "loading", "error", "denied", "expired"];
const MEASUREMENT_STATES = ["not-installed", "waiting", "connected", "connected-dropped", "no-snippet", "loading", "error", "denied", "expired"];

const MONEY_STATES = ["founder-statement-issued", "founder-statement-empty", "founder-statement-acknowledged", "founder-payment-issued", "founder-payment-marked", "founder-payment-completed", "founder-payment-unacknowledged", "founder-payment-disputed", "founder-dispute-disputed", "creator-statement-revised", "creator-statement-empty", "creator-payment-issued", "creator-payment-marked", "creator-payment-mismatch", "creator-payment-completed", "creator-payment-unacknowledged", "creator-payment-disputed", "creator-dispute-marked", "creator-dispute-disputed", "creator-payment-loading", "creator-payment-error", "creator-payment-permission", "creator-payment-expired"];
// The receipt screens (src/components/receipts/mock-receipts.ts keeps the matching list; a test holds them together).
export const RECEIPT_STATES = [
  "creator",
  "creator-public",
  "founder",
  "founder-spend",
  "none-unacknowledged",
  "none-disputed",
  "none-not-settled",
  "public",
  "public-no-amount",
  "public-unnamed",
  "withdrawn",
  "not-found",
  "signed-out",
  "not-yours",
  "error",
  "loading",
];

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
  { name: "pricing", path: "/pricing" },
  ...PRICING_STATES.map((state) => ({ name: `pricing preview, ${state}`, path: `/preview/pricing/${state}` })),
  ...ACCEPT_STATES.map((state) => ({ name: `invite preview, ${state}`, path: `/preview/invite/${state}` })),
  ...FOUNDER_INVITE_STATES.map((state) => ({ name: `founder invite preview, ${state}`, path: `/preview/founder-invite/${state}` })),
  ...RESULTS_STATES.map((state) => ({ name: `results preview, ${state}`, path: `/preview/results/${state}` })),
  ...MEASUREMENT_STATES.map((state) => ({ name: `measurement preview, ${state}`, path: `/preview/measurement/${state}` })),
  ...MONEY_STATES.map((state) => ({ name: `payment handshake preview, ${state}`, path: `/preview/money/${state}` })),
  ...RECEIPT_STATES.map((state) => ({ name: `receipt preview, ${state}`, path: `/preview/receipt/${state}` })),
  { name: "founder deliverable, live YouTube post", path: "/founder/deals/sample/deliverables/11" },
  { name: "founder review of reported numbers", path: "/founder/deals/sample/deliverables/15/review" },
  ...DASHBOARDS.flatMap((path) => SCENARIOS.map((sample) => ({ name: `${path}, ${sample}`, path: `${path}?sample=${sample}` }))),
];
