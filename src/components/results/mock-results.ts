import type { Results } from "./results-contract";
import type { ResultsActions, ResultsViewState } from "./results-view";

// Review aids: the results screen in every state, on invented data. Every name and figure is made up. The sample
// actions never reach a server.
export const SAMPLE_RESULTS: Results = {
  offer_title: "One launch video for the meeting-notes app.",
  startup_name: "Northwind Notes",
  state: "ready",
  first_email_on: null,
  cost_per_signup_cents: 468,
  cost_basis_signups: 64,
  provisional: true,
  stages: [
    { level: "content", count: 30000, source: "youtube_api", verified: true, lower_bound: false },
    { level: "engagement", count: 1300, source: "youtube_api", verified: true, lower_bound: false },
    { level: "traffic", count: 500, source: "link_page", verified: false, lower_bound: true },
    { level: "acquisition", count: 64, source: "pixel", verified: true, lower_bound: false },
    { level: "commercial", count: 3, source: "stripe", verified: true, lower_bound: false, net_revenue_cents: 42000 },
  ],
  leak: { from: "traffic", to: "acquisition" },
  creators: [
    { creator_id: "c1", deal_id: "d1", name: "Mei Tanaka", angle: "Meeting notes demo", format: "Video", views: 30000, views_source: "youtube_api", views_verified: true, clicks: 500, signups: 64, customers: 3, cost_per_customer_cents: 9984 },
    { creator_id: "c2", deal_id: "d2", name: "Jordan Lee", angle: "Action list walkthrough", format: "Short video", views: 18000, views_source: "creator_reported", views_verified: false, clicks: 410, signups: 42, customers: 2, cost_per_customer_cents: null },
    { creator_id: "c3", deal_id: "d3", name: "Sam Okafor", angle: "Team workflow story", format: "Newsletter", views: null, views_source: null, views_verified: false, clicks: 210, signups: 27, customers: 1, cost_per_customer_cents: null },
  ],
  winner_creator_id: null,
  winner_notes: null,
};

export const MOCK_RESULTS_STATES = ["ready", "winner", "no-signups", "measuring", "loading", "error", "denied", "expired"] as const;

export function findMockResults(state: string): ResultsViewState | null {
  switch (state) {
    case "ready":
      return { state: "ready", results: SAMPLE_RESULTS };
    case "winner":
      return { state: "ready", results: { ...SAMPLE_RESULTS, winner_creator_id: "c1", winner_notes: "Rebook for the spring launch." } };
    case "no-signups":
      return { state: "ready", results: { ...SAMPLE_RESULTS, cost_per_signup_cents: null, cost_basis_signups: 0, leak: null, stages: SAMPLE_RESULTS.stages.slice(0, 3), creators: [] } };
    case "measuring":
      return { state: "ready", results: { ...SAMPLE_RESULTS, state: "measuring", stages: [], creators: [], cost_per_signup_cents: null, cost_basis_signups: 0, leak: null, first_email_on: "2026-12-10" } };
    case "loading":
      return { state: "loading" };
    case "error":
      return { state: "error" };
    case "denied":
      return { state: "denied" };
    case "expired":
      return { state: "expired" };
    default:
      return null;
  }
}

export const sampleResultsActions: ResultsActions = {
  markWinner: async (creatorId, notes) => ({ ok: true, results: { ...SAMPLE_RESULTS, winner_creator_id: creatorId, winner_notes: notes } }),
  retry: () => undefined,
};
