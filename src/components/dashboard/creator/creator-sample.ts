import type { DealRow } from "../deal-types";
import type { SampleScenario } from "../sample";

// Sample creator data until the /api/v1 endpoints exist. The startups match the sample offers on the board, and every
// name is invented. Applications link to the public offer page; the deal workspace is not built yet.
function application(id: string, startup: string, title: string, slug: string, payCents: number, status: DealRow["status"], updatedOn: string): DealRow {
  return { id, kind: "application", status, offerTitle: title, counterpart: startup, payCents, updatedOn, href: `/offers/${slug}` } as DealRow;
}

function deal(
  id: string,
  startup: string,
  title: string,
  payCents: number,
  status: DealRow["status"],
  updatedOn: string,
  dueOn?: string,
  href = "/creator/deals",
): DealRow {
  return { id, kind: "deal", status, offerTitle: title, counterpart: startup, payCents, updatedOn, dueOn, href } as DealRow;
}

const BUSY: readonly DealRow[] = [
  deal("d1", "Tidepool Analytics", "Dashboard walkthrough", 20000, "paid_marked", "2026-12-02"),
  deal("d2", "Lumen Forms", "Short clips", 12500, "awaiting_confirmation", "2026-12-02", "2026-12-05"),
  deal("d3", "Pocketbook", "CLI review", 8000, "active", "2026-11-29", "2026-12-12", "/creator/deals/sample/deliverables"),
  application("a1", "Brightleaf Habits", "Affiliate post", "brightleaf-habits-affiliate", 5000, "submitted", "2026-12-01"),
  application("a2", "Quillstack", "Editor demo", "quillstack-editor-demo", 45000, "declined", "2026-11-27"),
  application("a3", "Ferrous AI", "Changelog thread", "ferrous-ai-changelog-thread", 30000, "auto_closed", "2026-11-20"),
  deal("d4", "Northwind Notes", "Launch video", 35000, "completed", "2026-11-18"),
  deal("d5", "Fieldnote", "Onboarding clip", 15000, "expired_unconfirmed", "2026-11-15"),
];

const WAITING: readonly DealRow[] = [
  application("a1", "Brightleaf Habits", "Affiliate post", "brightleaf-habits-affiliate", 5000, "submitted", "2026-12-02"),
];

const QUIET: readonly DealRow[] = [
  deal("d6", "Tidepool Analytics", "Dashboard walkthrough", 20000, "measuring", "2026-12-01"),
  deal("d4", "Northwind Notes", "Launch video", 35000, "completed", "2026-11-18"),
];

export function creatorSample(scenario: Exclude<SampleScenario, "error">): readonly DealRow[] {
  switch (scenario) {
    case "busy":
      return BUSY;
    case "waiting":
      return WAITING;
    case "quiet":
      return QUIET;
    case "first":
      return [];
  }
}
