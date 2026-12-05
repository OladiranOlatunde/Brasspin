import type { OfferView } from "./offer-types";

// Sample offers for the board and offer pages until the /api/v1 read endpoints exist (founder ruling).
// Every startup here is invented. Nothing on these pages is a real offer.
export type MockOffer = {
  offer: OfferView;
  publishedAt: string; // YYYY-MM-DD
};

export const MOCK_OFFERS: readonly MockOffer[] = [
  {
    publishedAt: "2026-12-01",
    offer: {
      slug: "northwind-notes-launch-video",
      startupName: "Northwind Notes",
      pitch: "A notes app that turns meeting recordings into a tidy action list.",
      payCents: 35000,
      slotsTotal: 3,
      slotsLeft: 3,
      objective: "trials",
      deliverableType: "sponsored_distribution",
      deliverables: [{ format: "Video", quantity: 1, dueDate: "2026-12-19" }],
      usageRights: "none",
      audienceProblem:
        "Founders and team leads who sit in back-to-back calls and lose the decisions afterwards.",
      mustShow: "A recording turning into a list of action items on screen.",
      mustAvoid: "No productivity claims in hours saved.",
      angleCards: [
        "Show the meeting-to-action-list flow on a real project.",
        "Explain how a team can find decisions after a call.",
      ],
      paymentDays: 7,
      status: "live",
    },
  },
  {
    publishedAt: "2026-11-30",
    offer: {
      slug: "tidepool-dashboard-walkthrough",
      startupName: "Tidepool Analytics",
      pitch: "Privacy-first web analytics with one dashboard and no cookie banner.",
      payCents: 20000,
      slotsTotal: 2,
      slotsLeft: 1,
      objective: "signups",
      deliverableType: "hybrid",
      deliverables: [
        { format: "Video", quantity: 1, dueDate: "2026-12-22" },
        { format: "Post", quantity: 1, dueDate: "2026-12-29" },
      ],
      usageRights: "repost",
      audienceProblem:
        "Indie developers and small SaaS teams who want traffic numbers without a consent banner on their site.",
      mustShow: "Installing the script and the first visit appearing in the dashboard.",
      mustAvoid: "Nothing in particular",
      paymentDays: 7,
      status: "live",
    },
  },
  {
    publishedAt: "2026-11-28",
    offer: {
      slug: "lumen-forms-short-clips",
      startupName: "Lumen Forms",
      pitch: "A form builder that works inside a chat message.",
      payCents: 12500,
      slotsTotal: 5,
      slotsLeft: 4,
      objective: "ugc_assets",
      deliverableType: "ugc_production",
      deliverables: [{ format: "Short video", quantity: 2, dueDate: "2026-12-26" }],
      usageRights: "ads",
      audienceProblem:
        "Community managers and course creators who collect sign-ups and feedback and hate sending people to a separate page.",
      mustShow: "Building a form in under a minute and sharing it in a chat.",
      mustAvoid: "No comparisons to named competitors.",
      paymentDays: 7,
      status: "live",
    },
  },
  {
    publishedAt: "2026-11-25",
    offer: {
      slug: "pocketbook-cli-review",
      startupName: "Pocketbook CLI",
      pitch: "A command-line tool that keeps freelance invoices in plain text files.",
      payCents: 8000,
      slotsTotal: 4,
      slotsLeft: 2,
      objective: "traffic",
      deliverableType: "sponsored_distribution",
      deliverables: [{ format: "Newsletter mention", quantity: 1, dueDate: "2026-12-18" }],
      usageRights: "none",
      audienceProblem:
        "Developers who freelance on the side and would rather write a text file than open a billing app.",
      mustShow: "The one-line command that creates an invoice.",
      mustAvoid: "Don't describe it as accounting software.",
      paymentDays: 7,
      status: "live",
    },
  },
  {
    publishedAt: "2026-11-24",
    offer: {
      slug: "brightleaf-habits-affiliate",
      startupName: "Brightleaf Habits",
      pitch: "A habit tracker with a weekly review that takes two minutes.",
      payCents: 5000,
      slotsTotal: 10,
      slotsLeft: 7,
      objective: "purchases",
      deliverableType: "sponsored_distribution",
      deliverables: [{ format: "Post", quantity: 2, dueDate: "2027-01-08" }],
      usageRights: "none",
      audienceProblem:
        "People who start habit apps every January and drop them by February because the review feels like homework.",
      mustShow: "The weekly review screen and how long it takes.",
      mustAvoid: "No health or medical claims.",
      paymentDays: 7,
      status: "live",
    },
  },
  {
    publishedAt: "2026-11-20",
    offer: {
      slug: "quillstack-editor-demo",
      startupName: "Quillstack",
      pitch: "A writing editor that keeps drafts as plain files you own.",
      payCents: 45000,
      slotsTotal: 1,
      slotsLeft: 0,
      objective: "signups",
      deliverableType: "sponsored_distribution",
      deliverables: [{ format: "Video", quantity: 1, dueDate: "2026-12-12" }],
      usageRights: "repost",
      audienceProblem:
        "Writers and newsletter authors who are tired of losing control of their drafts inside a hosted tool.",
      mustShow: "Opening a draft from the folder and editing it in another app.",
      mustAvoid: "Nothing in particular",
      paymentDays: 7,
      status: "full",
    },
  },
  {
    publishedAt: "2026-10-30",
    offer: {
      slug: "ferrous-ai-changelog-thread",
      startupName: "Ferrous AI",
      pitch: "An assistant that drafts release notes from your merged pull requests.",
      payCents: 30000,
      slotsTotal: 2,
      slotsLeft: 1,
      objective: "trials",
      deliverableType: "hybrid",
      deliverables: [{ format: "Post", quantity: 1, dueDate: "2026-11-27" }],
      usageRights: "none",
      audienceProblem:
        "Maintainers of small open-source and SaaS projects who write release notes by hand once a month, late.",
      mustShow: "A merged pull request becoming a release note.",
      mustAvoid: "Nothing in particular",
      paymentDays: 7,
      status: "ended",
    },
  },
];

export function findMockOffer(slug: string): MockOffer | undefined {
  return MOCK_OFFERS.find((item) => item.offer.slug === slug);
}
