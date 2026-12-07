import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe, expect, it } from "vitest";
import FounderEvidenceReviewPage from "@/app/(app)/founder/deals/[dealId]/deliverables/[n]/review/page";
import { findMockDeliverable } from "./mock-deliverables";
import { FounderEvidenceReview } from "./founder-evidence-review";

describe("founder creator-reported number review", () => {
  afterEach(cleanup);
  it("routes to a 3-day review with the source, counts, and accept or exclude choices", async () => {
    const html = renderToStaticMarkup(await FounderEvidenceReviewPage({ params: Promise.resolve({ dealId: "sample", n: "15" }) }));
    expect(html).toContain("Review creator-reported numbers");
    expect(html).toContain("Decide by Fri 4 Dec 2026");
    expect(html).toContain("4,200 views");
    expect(html).toContain("Reported by creator");
    expect(html).toContain("Accept numbers");
    expect(html).toContain("Exclude numbers");
    expect(html).toContain("Record decision");
  });

  it("excludes numbers when the founder review window has elapsed", () => {
    const deliverable = findMockDeliverable("sample", "15")!.deliverable;
    const html = renderToStaticMarkup(<FounderEvidenceReview deliverable={deliverable} today="2026-12-05" />);
    expect(html).toContain("The 3-day review window has ended");
    expect(html).not.toContain("Record decision");
  });

  it("records the founder's selected accept or exclude decision in the sample UI", () => {
    const deliverable = findMockDeliverable("sample", "15")!.deliverable;
    render(<FounderEvidenceReview deliverable={deliverable} today="2026-12-03" />);
    fireEvent.click(screen.getByLabelText("Exclude numbers"));
    fireEvent.click(screen.getByRole("button", { name: "Record decision" }));
    expect(screen.getByRole("status").textContent).toContain("Numbers excluded");
  });
});
