import { describe, expect, it } from "vitest";
import { parsePassEvent } from "@/server/passes/events";

const PASS = "22222222-2222-4222-8222-222222222222";

describe("parsePassEvent", () => {
  it("reads a paid order: ids, the pre-tax amount, and the pass id from metadata", () => {
    expect(parsePassEvent({ type: "order.paid", data: { id: "o1", checkout_id: "c1", subtotal_amount: 4900, total_amount: 5300, metadata: { pass_id: PASS } } })).toEqual({
      kind: "paid", orderId: "o1", checkoutId: "c1", passId: PASS, amountCents: 4900,
    });
  });
  it("a missing or non-integer amount is null, so the pass is never granted on a guess", () => {
    expect(parsePassEvent({ type: "order.paid", data: { id: "o1", subtotal_amount: Number.POSITIVE_INFINITY } })).toMatchObject({ amountCents: null });
    expect(parsePassEvent({ type: "order.paid", data: { id: "o1", subtotal_amount: "4900" } })).toMatchObject({ amountCents: null });
  });
  it("reads a refund", () => {
    expect(parsePassEvent({ type: "order.refunded", data: { id: "o1", metadata: { pass_id: "not-a-uuid" } } })).toEqual({ kind: "refunded", orderId: "o1", checkoutId: null, passId: null });
  });
  it("ignores everything else", () => {
    for (const body of [null, "x", [], {}, { type: "customer.created", data: {} }, { type: "order.paid" }, { type: "order.paid", data: { id: "" } }]) {
      expect(parsePassEvent(body)).toEqual({ kind: "ignored" });
    }
  });
});
