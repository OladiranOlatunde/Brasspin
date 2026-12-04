import { describe, expect, it } from "vitest";
import { templates } from "./templates";
const input = { offer: "Demo", creator: "Demo creator", date: "Tomorrow", count: 3, amount: "$10.00", product: "Demo", what: "Link", details: "<script>", url: "https://example.com/action", repeatUrl: "https://example.com/repeat", unsubscribeUrl: "https://example.com/unsubscribe", contactReason: "We found your public product listing." };
describe("transactional templates", () => {
  it("covers all 29 email IDs", () => expect(Object.keys(templates)).toHaveLength(29));
  it.each(Object.entries(templates))("%s renders safely", (_id, template) => { const result = template(input); expect(result.subject).toBeTruthy(); expect(result.subject.length).toBeLessThan(90); expect(result.subject).not.toContain("!"); expect(result.text).toContain(input.url); expect(result.html).toContain("&lt;script&gt;"); expect(result.html).not.toContain("<script>"); expect(() => template({...input, url: "javascript:alert(1)"})).toThrow(); });
});
