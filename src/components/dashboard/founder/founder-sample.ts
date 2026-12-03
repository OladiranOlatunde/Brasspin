import type { DealRow } from "../deal-types";
import type { SampleScenario } from "../sample";
import type { FounderData, FounderOfferRow } from "./founder-types";

// Sample founder data until the /api/v1 endpoints exist. Every name here is invented; the dashboard says so.
const LAUNCH = "Northwind Notes launch video";

function offer(over: Partial<FounderOfferRow> & Pick<FounderOfferRow, "title" | "status">): FounderOfferRow {
  return {
    payCents: 35000,
    slotsTotal: 3,
    slotsLeft: 3,
    href: "/offers/northwind-notes-launch-video",
    ...over,
  };
}

function application(id: string, creator: string, updatedOn: string): DealRow {
  return {
    id,
    kind: "application",
    status: "submitted",
    offerTitle: LAUNCH,
    counterpart: creator,
    payCents: 35000,
    updatedOn,
    href: "/founder/deals",
  };
}

function deal(id: string, creator: string, status: DealRow["status"], updatedOn: string, dueOn?: string): DealRow {
  return {
    id,
    kind: "deal",
    status,
    offerTitle: LAUNCH,
    counterpart: creator,
    payCents: 35000,
    updatedOn,
    dueOn,
    href: "/founder/deals",
  } as DealRow;
}

const BUSY: FounderData = {
  offers: [
    offer({ title: LAUNCH, status: "live", slotsLeft: 1, listingEndsOn: "2026-12-30" }),
    offer({
      title: "Northwind Notes onboarding clips",
      status: "draft",
      payCents: 20000,
      slotsTotal: 2,
      slotsLeft: 2,
      href: "/founder/offers/new",
    }),
    offer({
      title: "Northwind Notes webinar clip",
      status: "expired",
      payCents: 15000,
      slotsTotal: 1,
      slotsLeft: 0,
      listingEndsOn: "2026-11-20",
      href: "/founder/offers",
    }),
  ],
  rows: [
    application("a1", "Ada Quill", "2026-12-01"),
    application("a2", "Ben Ortega", "2026-11-30"),
    deal("d1", "Mei Tanaka", "statement_issued", "2026-12-02"),
    deal("d2", "Sam Okoye", "awaiting_confirmation", "2026-12-02", "2026-12-05"),
    deal("d3", "Priya Nair", "active", "2026-11-28"),
    deal("d4", "Luis Park", "disputed", "2026-11-25"),
    deal("d5", "Jo Reyes", "completed", "2026-11-20"),
  ],
};

const WAITING: FounderData = {
  offers: [offer({ title: LAUNCH, status: "live", listingEndsOn: "2026-12-30" })],
  rows: [],
};

const QUIET: FounderData = {
  offers: [offer({ title: LAUNCH, status: "live", slotsLeft: 2, listingEndsOn: "2026-12-30" })],
  rows: [deal("d3", "Priya Nair", "measuring", "2026-12-01"), deal("d5", "Jo Reyes", "completed", "2026-11-20")],
};

const FIRST: FounderData = { offers: [], rows: [] };

export function founderSample(scenario: Exclude<SampleScenario, "error">): FounderData {
  switch (scenario) {
    case "busy":
      return BUSY;
    case "waiting":
      return WAITING;
    case "quiet":
      return QUIET;
    case "first":
      return FIRST;
  }
}
