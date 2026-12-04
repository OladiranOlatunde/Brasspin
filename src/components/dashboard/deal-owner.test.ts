import { describe, expect, it } from "vitest";
import { actingParty, waitingFor, type Owner } from "./deal-owner";
import { APPLICATION_STATUSES, DEAL_STATES, type DealRow } from "./deal-types";

function application(status: (typeof APPLICATION_STATUSES)[number]): DealRow {
  return { id: "a", kind: "application", status, offerTitle: "o", counterpart: "c", payCents: 100, updatedOn: "2026-12-01", href: "/x" };
}
function deal(status: (typeof DEAL_STATES)[number]): DealRow {
  return { id: "d", kind: "deal", status, offerTitle: "o", counterpart: "c", payCents: 100, updatedOn: "2026-12-01", href: "/x" };
}

const DEAL_OWNERS: Record<(typeof DEAL_STATES)[number], Owner> = {
  invited: "creator",
  awaiting_confirmation: "creator",
  active: "creator",
  measuring: "nobody",
  awaiting_founder_review: "founder",
  statement_issued: "founder",
  paid_marked: "creator",
  completed: "nobody",
  disputed: "nobody",
  cancelled: "nobody",
  lapsed: "nobody",
  completed_unacknowledged: "nobody",
  expired_unconfirmed: "nobody",
};

describe("actingParty", () => {
  it.each(DEAL_STATES)("names an owner for the deal state %s", (state) => {
    expect(actingParty(deal(state))).toBe(DEAL_OWNERS[state]);
  });

  it("waits on the founder only for a submitted application", () => {
    for (const status of APPLICATION_STATUSES) {
      expect(actingParty(application(status))).toBe(status === "submitted" ? "founder" : "nobody");
    }
  });
});

describe("waitingFor", () => {
  it("says you or them from each side's point of view", () => {
    expect(waitingFor("founder", application("submitted"))).toEqual({ kind: "you" });
    expect(waitingFor("creator", application("submitted"))).toEqual({ kind: "them" });
    expect(waitingFor("creator", deal("paid_marked"))).toEqual({ kind: "you" });
    expect(waitingFor("founder", deal("paid_marked"))).toEqual({ kind: "them" });
  });

  it("says nobody for finished, measuring and disputed rows", () => {
    for (const role of ["founder", "creator"] as const) {
      expect(waitingFor(role, deal("completed"))).toEqual({ kind: "none" });
      expect(waitingFor(role, deal("measuring"))).toEqual({ kind: "none" });
      expect(waitingFor(role, deal("disputed"))).toEqual({ kind: "none" });
    }
  });
});
