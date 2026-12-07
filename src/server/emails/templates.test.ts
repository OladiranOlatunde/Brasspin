import { describe, expect, it } from "vitest";
import { templates } from "./templates";
const input = { offer: "Demo", creator: "Demo creator", date: "Tomorrow", count: 3, amount: "$10.00", product: "Demo", what: "Link", details: "<script>", url: "https://example.com/action", repeatUrl: "https://example.com/repeat", unsubscribeUrl: "https://example.com/unsubscribe", contactReason: "We found your public product listing.", digestOffers: [{ offer: "Demo offer", summary: "A short description.", url: "https://example.com/offers/demo" }] };
describe("transactional templates", () => {
  it("covers all 29 email IDs", () => expect(Object.keys(templates)).toHaveLength(29));
  it.each(Object.entries(templates))("%s renders escaped HTML and plain text", (_id, template) => {
    const result = template(input);
    expect(result.subject).toBeTruthy();
    expect(result.subject.length).toBeLessThan(90);
    expect(result.subject).not.toMatch(/[!\r\n]/);
    expect(result.text).toContain(input.url);
    expect(result.text).toContain(input.details);
    expect(result.html).toContain("&lt;script&gt;");
    expect(result.html).not.toContain("<script>");
    expect(result.html + result.text).not.toContain("!");
    expect(() => template({ ...input, url: "javascript:alert(1)" })).toThrow();
  });

  it("includes the creator alerts digest and unsubscribe in HTML and plain text", () => {
    const result = templates["E-22"](input);
    expect(result.html).toContain("Demo offer");
    expect(result.html).toContain("Unsubscribe");
    expect(result.text).toContain("Demo offer\nA short description.\nhttps://example.com/offers/demo");
    expect(result.text).toContain(`Unsubscribe: ${input.unsubscribeUrl}`);
  });

  it("requires a nonempty digest and unsubscribe destination", () => {
    expect(() => templates["E-22"]({ ...input, digestOffers: [] })).toThrow("at least one offer");
    expect(() => templates["E-22"]({ ...input, unsubscribeUrl: undefined })).toThrow("unsubscribe URL");
  });

  it("includes E-25 contact reason and one-click opt-out in both formats", () => {
    const result = templates["E-25"](input);
    expect(result.text).toContain("Why we contacted you: We found your public product listing.");
    expect(result.text).toContain(`Don’t contact me: ${input.unsubscribeUrl}`);
    expect(result.html).toContain("Don’t contact me");
    expect(() => templates["E-25"]({ ...input, contactReason: " " })).toThrow("Contact reason required");
    expect(() => templates["E-25"]({ ...input, unsubscribeUrl: undefined })).toThrow("One-click contact opt-out URL required");
  });
});
