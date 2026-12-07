import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CreatorAlertPreferences, FounderAlertPreferences } from "./alert-preferences";

describe("alert preference screens", () => {
  it("keeps mandatory founder messages separate from optional results email", () => {
    const html = renderToStaticMarkup(<FounderAlertPreferences />);
    expect(html).toContain("Day 7 and day 14 results emails");
    expect(html).toContain("Statements, payment updates, disputes, integrity notices and account messages remain on.");
    expect(html).toContain("Sample settings only");
  });

  it("shows unchecked consent for creator offer alerts and explains double opt-in", () => {
    const html = renderToStaticMarkup(<CreatorAlertPreferences />);
    expect(html).toContain('type="checkbox"');
    expect(html).not.toContain('type="checkbox" checked');
    expect(html).toContain("I agree to receive offer alerts by email.");
    expect(html).toContain("double opt-in");
  });
});
