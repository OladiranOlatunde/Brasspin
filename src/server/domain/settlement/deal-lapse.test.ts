import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DELIVERABLE_STATUSES } from "@/server/domain/enums";
import { deliverableMachine, isTerminal } from "@/server/domain/states";
import { LAPSE_DELIVERABLE_STATUSES, planDealLapse } from "@/server/domain/settlement/deal-lapse";

const deliverables = (...statuses: string[]) => statuses.map((status) => ({ status }));

describe("which deliverable statuses count as lapsed or cancelled", () => {
  it("are the two terminal statuses that are not approved or rejected, read from the deliverable machine", () => {
    expect([...LAPSE_DELIVERABLE_STATUSES].sort()).toEqual(["cancelled", "lapsed"]);
    for (const status of LAPSE_DELIVERABLE_STATUSES) expect(isTerminal(deliverableMachine, status)).toBe(true);
  });
});

describe("planDealLapse (PRD 10.5.3: active --all deliverables lapsed/cancelled--> lapsed)", () => {
  it("lapses an active deal whose deliverables are all lapsed or cancelled, with the states from the deal machine", () => {
    expect(planDealLapse({ status: "active", deliverables: deliverables("lapsed", "cancelled", "lapsed") })).toEqual({ kind: "lapse", from: "active", to: "lapsed" });
    expect(planDealLapse({ status: "active", deliverables: deliverables("cancelled") }).kind).toBe("lapse");
  });

  it("never moves a deal with no deliverables", () => {
    expect(planDealLapse({ status: "active", deliverables: [] })).toEqual({ kind: "wait", reason: "no_deliverables" });
  });

  it("leaves a deal alone when any deliverable is approved, rejected or still in progress", () => {
    for (const other of DELIVERABLE_STATUSES.filter((status) => !LAPSE_DELIVERABLE_STATUSES.includes(status))) {
      expect(planDealLapse({ status: "active", deliverables: deliverables("lapsed", other) })).toEqual({ kind: "wait", reason: "deliverable_not_lapsed_or_cancelled" });
    }
  });

  it("only acts on an active deal", () => {
    for (const status of ["awaiting_confirmation", "invited", "measuring", "lapsed", "cancelled", "statement_issued"]) {
      expect(planDealLapse({ status, deliverables: deliverables("lapsed") })).toEqual({ kind: "wait", reason: "not_active" });
    }
  });

  it("property: lapses exactly when the deal is active, has deliverables, and every one is lapsed or cancelled", () => {
    fc.assert(
      fc.property(fc.constantFrom("active", "measuring", "awaiting_confirmation"), fc.array(fc.constantFrom(...DELIVERABLE_STATUSES), { maxLength: 6 }), (status, statuses) => {
        const expected = status === "active" && statuses.length > 0 && statuses.every((item) => LAPSE_DELIVERABLE_STATUSES.includes(item));
        expect(planDealLapse({ status, deliverables: deliverables(...statuses) }).kind === "lapse").toBe(expected);
      }),
    );
  });
});
