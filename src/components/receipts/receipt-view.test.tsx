import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReceiptView } from "./receipt-view";

describe("receipt privacy states", () => {
  it("starts as a private sample receipt", () => {
    const html = renderToStaticMarkup(<ReceiptView role="creator" />);
    expect(html).toContain("Sample receipt preview");
    expect(html).toContain("Show this on my profile");
    expect(html).toContain("Northwind Notes");
  });

  it("does not show private receipt details on the unpublished public route", () => {
    const html = renderToStaticMarkup(<ReceiptView role="creator" isPublic />);
    expect(html).toContain("This receipt is private");
    expect(html).not.toContain("Northwind Notes · Creator launch");
  });

  it("keeps exact spend hidden publicly unless the founder allows it", () => {
    const hidden = renderToStaticMarkup(<ReceiptView role="creator" isPublic published />);
    expect(hidden).toContain("Exact spend is hidden");
    const visible = renderToStaticMarkup(<ReceiptView role="creator" isPublic published spendVisible />);
    expect(visible).toContain("$750.00");
    expect(visible).toContain("Hide amounts");
  });
});
