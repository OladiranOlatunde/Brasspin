import { describe, expect, it } from "vitest";
import { readCheckoutGate } from "./feature-flags";

const open = { PASS_CHECKOUT_ENABLED: "true", PASS_SELLER_NAME: "Sample seller", PASS_REFUND_URL: "/refunds" };

describe("readCheckoutGate: closed unless all three are right", () => {
  it("is closed by default", () => {
    expect(readCheckoutGate({})).toBeNull();
  });

  it("opens only with the exact text true, a seller name and a refund address", () => {
    expect(readCheckoutGate(open)).toEqual({ sellerName: "Sample seller", refundHref: "/refunds" });
    for (const value of [undefined, "", "TRUE", "1", "yes", "false"]) {
      expect(readCheckoutGate({ ...open, PASS_CHECKOUT_ENABLED: value })).toBeNull();
    }
  });

  it("stays closed when the seller or the refund terms are missing, so nobody pays before reading them", () => {
    expect(readCheckoutGate({ ...open, PASS_SELLER_NAME: undefined })).toBeNull();
    expect(readCheckoutGate({ ...open, PASS_SELLER_NAME: "   " })).toBeNull();
    expect(readCheckoutGate({ ...open, PASS_REFUND_URL: undefined })).toBeNull();
    expect(readCheckoutGate({ ...open, PASS_SELLER_NAME: "x".repeat(121) })).toBeNull();
  });

  it("accepts an https address or a site path, and nothing else", () => {
    expect(readCheckoutGate({ ...open, PASS_REFUND_URL: "https://example.com/refunds" })?.refundHref).toBe("https://example.com/refunds");
    for (const bad of ["http://example.com", "javascript:alert(1)", "//evil.example", "/\\evil.example", "refunds", "data:text/html,x"]) {
      expect(readCheckoutGate({ ...open, PASS_REFUND_URL: bad }), bad).toBeNull();
    }
  });
});
