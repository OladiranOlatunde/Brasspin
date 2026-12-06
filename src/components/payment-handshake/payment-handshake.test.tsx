import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaymentHandshake } from "./payment-handshake";

describe("payment handshake", () => {
  it("shows the founder's method, reference and amount fields before marking paid", () => {
    const html = renderToStaticMarkup(<PaymentHandshake role="founder" initialState="statement_issued" />);
    expect(html).toContain("Payment method");
    expect(html).toContain("Payment reference");
    expect(html).toContain("Amount marked (USD)");
  });

  it("shows a partial-payment mismatch to the creator", () => {
    const html = renderToStaticMarkup(<PaymentHandshake role="creator" initialState="paid_marked" initialAmountCents={60000} />);
    expect(html).toContain("Marked paid: $600.00. Statement total: $750.00.");
    expect(html).toContain("I received it");
    expect(html).toContain("There&#x27;s a problem");
  });
});
