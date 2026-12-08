import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatementView } from "./statement-view";

// Ruling 12: the word "best" stays banned. The views line says "highest-viewed" instead.
describe("the sample statement", () => {
  it.each(["founder", "creator"] as const)("words the views bonus line without 'best' (%s)", (role) => {
    const out = renderToStaticMarkup(<StatementView role={role} />);
    expect(out).toContain("Highest-viewed deliverable reached 250,000 views");
    expect(out).not.toMatch(/\bbest\b/i);
  });
});
