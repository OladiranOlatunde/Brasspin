import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES, DEAL_STATES, type DealRow } from "../deal-types";
import { rankTasks, splitTasks } from "../next-task";
import { SAMPLE_TODAY } from "../sample";
import { creatorSample } from "./creator-sample";
import { creatorTasks, pendingApplications } from "./creator-tasks";

function deal(status: (typeof DEAL_STATES)[number], over: Partial<DealRow> = {}): DealRow {
  return {
    id: `d-${status}`,
    kind: "deal",
    status,
    offerTitle: "Offer",
    counterpart: "Lumen Forms",
    payCents: 12500,
    updatedOn: "2026-12-01",
    href: "/creator/deals",
    ...over,
  } as DealRow;
}

describe("creatorTasks", () => {
  it("creates a task only for the four deal states the creator owns", () => {
    const withTask = DEAL_STATES.filter((state) => creatorTasks([deal(state)]).length > 0);
    expect(withTask).toEqual(["invited", "awaiting_confirmation", "active", "paid_marked"]);
  });

  it("creates no task for an application, whatever its status", () => {
    for (const status of APPLICATION_STATUSES) {
      const row = { ...deal("active"), kind: "application", status } as DealRow;
      expect(creatorTasks([row])).toEqual([]);
    }
  });

  it("asks the creator to confirm a payment marked paid, as money, with the amount to the cent", () => {
    const [task] = creatorTasks([deal("paid_marked", { payCents: 20000, counterpart: "Tidepool Analytics" })]);
    expect(task).toMatchObject({
      kind: "money",
      title: "Confirm Tidepool Analytics paid you",
      detail: "$200.00 was marked paid. Confirm once it reaches you, or say if it hasn't.",
    });
  });

  it("never describes marked paid as money received", () => {
    const [task] = creatorTasks([deal("paid_marked")]);
    expect(`${task?.title} ${task?.detail}`.toLowerCase()).not.toMatch(/you were paid|received|guarantee/);
  });

  it("carries the deadline of a terms confirmation and of a delivery", () => {
    expect(creatorTasks([deal("awaiting_confirmation", { dueOn: "2026-12-05" })])[0]).toMatchObject({
      title: "Confirm the terms with Lumen Forms",
      detail: "Lumen Forms agreed to these terms by publishing the offer. Confirm within 72 hours to start.",
      actionLabel: "Confirm terms",
      dueOn: "2026-12-05",
    });
    expect(creatorTasks([deal("active", { dueOn: "2026-12-12" })])[0]?.dueOn).toBe("2026-12-12");
  });
});

describe("pendingApplications", () => {
  it("keeps only submitted applications", () => {
    const rows = creatorSample("busy");
    expect(pendingApplications(rows).map((r) => r.id)).toEqual(["a1"]);
  });
});

describe("creator samples", () => {
  it("busy: money, then the urgent terms confirmation, then the delivery", () => {
    const ranked = rankTasks(creatorTasks(creatorSample("busy")), SAMPLE_TODAY);
    expect(ranked.map((t) => t.id)).toEqual(["paid:d1", "confirm:d2", "deliver:d3"]);
    const split = splitTasks(creatorTasks(creatorSample("busy")), SAMPLE_TODAY);
    expect(split.next?.id).toBe("paid:d1");
    expect(split.hidden).toBe(0);
  });

  it.each(["waiting", "quiet", "first"] as const)("%s: nothing needs the creator", (scenario) => {
    expect(creatorTasks(creatorSample(scenario))).toEqual([]);
  });

  it("only uses real application and deal states, and integer cents", () => {
    for (const scenario of ["busy", "waiting", "quiet", "first"] as const) {
      for (const row of creatorSample(scenario)) {
        expect(row.kind === "deal" ? DEAL_STATES : APPLICATION_STATUSES).toContain(row.status);
        expect(Number.isInteger(row.payCents)).toBe(true);
      }
    }
  });

  it("covers every status a creator can see in the busy sample except the system-owned ones", () => {
    const seen = new Set(creatorSample("busy").map((r) => r.status));
    for (const status of ["paid_marked", "awaiting_confirmation", "active", "submitted", "declined", "auto_closed", "completed", "expired_unconfirmed"]) {
      expect(seen.has(status as never)).toBe(true);
    }
  });
});
