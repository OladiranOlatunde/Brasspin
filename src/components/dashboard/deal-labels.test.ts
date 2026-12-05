import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES, DEAL_STATES, type DealRow } from "./deal-types";
import { dueLabel, stateLabel, stateTone, waitingLabel } from "./deal-labels";

function row(kind: "application" | "deal", status: string): DealRow {
  return {
    id: "r",
    kind,
    status,
    offerTitle: "Offer",
    counterpart: "Northwind Notes",
    payCents: 35000,
    updatedOn: "2026-12-01",
    href: "/x",
  } as DealRow;
}

describe("stateLabel", () => {
  it.each(APPLICATION_STATUSES)("has a label for the application status %s, both sides", (status) => {
    for (const role of ["founder", "creator"] as const) {
      expect(stateLabel(row("application", status), role).length).toBeGreaterThan(0);
    }
  });

  it.each(DEAL_STATES)("has a label for the deal state %s", (state) => {
    expect(stateLabel(row("deal", state), "founder").length).toBeGreaterThan(0);
  });

  it("never tells a creator they were rejected", () => {
    expect(stateLabel(row("application", "declined"), "creator")).toBe("Not this time");
    expect(stateLabel(row("application", "declined"), "founder")).toBe("Declined");
  });
});

describe("stateTone", () => {
  it("uses a status colour only for a dispute and for money marked paid", () => {
    expect(stateTone(row("deal", "disputed"))).toBe("disputed");
    expect(stateTone(row("deal", "paid_marked"))).toBe("provisional");
    for (const state of DEAL_STATES.filter((s) => s !== "disputed" && s !== "paid_marked")) {
      expect(stateTone(row("deal", state))).toBeNull();
    }
    for (const status of APPLICATION_STATUSES) expect(stateTone(row("application", status))).toBeNull();
  });
});

describe("waitingLabel", () => {
  it("says who has the next move", () => {
    expect(waitingLabel("founder", row("application", "submitted"))).toBe("Waiting on you");
    expect(waitingLabel("creator", row("application", "submitted"))).toBe("Waiting on Northwind Notes");
  });
  it("says nothing when nobody has to act", () => {
    expect(waitingLabel("creator", row("deal", "completed"))).toBeNull();
  });
});

describe("dueLabel", () => {
  const today = "2026-12-03";
  it("words overdue, today, tomorrow and later dates", () => {
    expect(dueLabel("2026-12-01", today)).toBe("Overdue, was due Tue 1 Dec 2026");
    expect(dueLabel("2026-12-03", today)).toBe("Due today");
    expect(dueLabel("2026-12-04", today)).toBe("Due tomorrow");
    expect(dueLabel("2026-12-10", today)).toBe("Due Thu 10 Dec 2026");
  });
  it("falls back to the raw text for a malformed date", () => {
    expect(dueLabel("soon", today)).toBe("Due soon");
  });
});
