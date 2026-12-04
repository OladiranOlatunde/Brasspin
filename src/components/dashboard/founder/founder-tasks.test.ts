import { describe, expect, it } from "vitest";
import { DEAL_STATES, type DealRow } from "../deal-types";
import { rankTasks, splitTasks } from "../next-task";
import { SAMPLE_TODAY } from "../sample";
import { founderSample } from "./founder-sample";
import { founderTasks } from "./founder-tasks";
import type { FounderData } from "./founder-types";

function deal(status: (typeof DEAL_STATES)[number], over: Partial<DealRow> = {}): DealRow {
  return {
    id: `d-${status}`,
    kind: "deal",
    status,
    offerTitle: "Offer",
    counterpart: "Ada Quill",
    payCents: 35000,
    updatedOn: "2026-12-01",
    href: "/founder/deals",
    ...over,
  } as DealRow;
}

const NO_OFFERS: FounderData["offers"] = [];

describe("founderTasks", () => {
  it("asks the founder to pay and mark paid when a statement is issued, with the amount to the cent", () => {
    const [task] = founderTasks({ offers: NO_OFFERS, rows: [deal("statement_issued")] });
    expect(task).toMatchObject({
      kind: "money",
      title: "Pay Ada Quill and mark it paid",
      detail: "$350.00 is due to Ada Quill. You pay them directly, then mark it paid here.",
    });
  });

  it("asks for a review with a three-day deadline", () => {
    const [task] = founderTasks({ offers: NO_OFFERS, rows: [deal("awaiting_founder_review")] });
    expect(task).toMatchObject({ kind: "money", title: "Review Ada Quill's results", dueOn: "2026-12-04" });
  });

  it("creates a task only for the two deal states the founder owns", () => {
    const withTask = DEAL_STATES.filter((state) => founderTasks({ offers: NO_OFFERS, rows: [deal(state)] }).length > 0);
    expect(withTask).toEqual(["awaiting_founder_review", "statement_issued"]);
  });

  it("groups new applications by offer, with the auto-close date of the oldest", () => {
    const app = (id: string, updatedOn: string): DealRow => ({
      id,
      kind: "application",
      status: "submitted",
      offerTitle: "Offer",
      counterpart: id,
      payCents: 100,
      updatedOn,
      href: "/founder/deals",
    });
    const [task, ...rest] = founderTasks({ offers: NO_OFFERS, rows: [app("a", "2026-12-01"), app("b", "2026-11-30")] });
    expect(rest).toEqual([]);
    expect(task).toMatchObject({ kind: "applicant", title: "2 new applications", dueOn: "2026-12-07" });
    expect(task?.detail).toContain("close on their own after 7 days");
    expect(founderTasks({ offers: NO_OFFERS, rows: [app("a", "2026-12-01")] })[0]?.title).toBe("1 new application");
  });

  it("does not count answered applications", () => {
    const answered: DealRow = {
      id: "x",
      kind: "application",
      status: "declined",
      offerTitle: "Offer",
      counterpart: "c",
      payCents: 100,
      updatedOn: "2026-12-01",
      href: "/x",
    };
    expect(founderTasks({ offers: NO_OFFERS, rows: [answered] })).toEqual([]);
  });
});

describe("founder samples", () => {
  it("busy: money first, then applicants, then the draft", () => {
    expect(rankTasks(founderTasks(founderSample("busy")), SAMPLE_TODAY).map((t) => t.id)).toEqual([
      "pay:d1",
      "applicants:Northwind Notes launch video",
      "draft:Northwind Notes onboarding clips",
    ]);
    const split = splitTasks(founderTasks(founderSample("busy")), SAMPLE_TODAY);
    expect(split.next?.id).toBe("pay:d1");
    expect(split.others.map((t) => t.id)).toEqual(["applicants:Northwind Notes launch video", "draft:Northwind Notes onboarding clips"]);
    expect(split.hidden).toBe(0);
  });

  it("waiting: a live offer with no applications asks to be shared", () => {
    const [task, ...rest] = founderTasks(founderSample("waiting"));
    expect(rest).toEqual([]);
    expect(task).toMatchObject({ title: "Share your offer", kind: "other" });
    expect(task?.detail).toBe("Northwind Notes launch video has 3 spots left. We'll email you when someone applies.");
  });

  it.each(["quiet", "first"] as const)("%s: nothing needs the founder", (scenario) => {
    expect(founderTasks(founderSample(scenario))).toEqual([]);
  });

  it("only uses real offer and deal states", () => {
    for (const scenario of ["busy", "waiting", "quiet", "first"] as const) {
      for (const row of founderSample(scenario).rows) {
        if (row.kind === "deal") expect(DEAL_STATES).toContain(row.status);
        expect(Number.isInteger(row.payCents)).toBe(true);
      }
      for (const offer of founderSample(scenario).offers) {
        expect(Number.isInteger(offer.payCents)).toBe(true);
        expect(offer.slotsLeft).toBeLessThanOrEqual(offer.slotsTotal);
      }
    }
  });
});
