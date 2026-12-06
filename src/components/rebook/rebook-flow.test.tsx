import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CreatorRebookInvitation, FounderRebookFlow } from "./rebook-flow";

describe("private rebook flow", () => {
  it("clones editable terms without a listing fee", () => {
    const html = renderToStaticMarkup(<FounderRebookFlow />);
    expect(html).toContain("No listing fee");
    expect(html).toContain("private invitation");
    expect(html).toContain("Review and invite");
    expect(html).toContain("What you learned last time");
  });

  it("shows the creator fresh terms with accept and decline actions", () => {
    const html = renderToStaticMarkup(<CreatorRebookInvitation />);
    expect(html).toContain("Nothing carries over silently");
    expect(html).toContain("Accept terms");
    expect(html).toContain("Decline invitation");
  });
});
