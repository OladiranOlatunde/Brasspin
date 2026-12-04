import { describe, expect, it } from "vitest";
import { templates } from "./templates";
const input = { offer: "Demo", creator: "Demo creator", date: "Tomorrow", count: 3, amount: "$10.00", product: "Demo", what: "Link", details: "<script>", url: "https://example.com/action", repeatUrl: "https://example.com/repeat" };
describe("transactional templates", () => {
  it("covers all 28 transactional IDs", () => expect(Object.keys(templates)).toHaveLength(28));
  it.each(Object.entries(templates))("%s renders safely", (_id, template) => { const result = template(input); expect(result.subject).toBeTruthy(); expect(result.text).toContain(input.url); expect(result.html).toContain("&lt;script&gt;"); expect(result.html).not.toContain("<script>"); expect(() => template({...input, url: "javascript:alert(1)"})).toThrow(); });
});
