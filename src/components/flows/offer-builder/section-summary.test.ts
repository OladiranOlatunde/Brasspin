import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, SECTIONS, type OfferDraft } from "./offer-draft";
import { sectionSummary } from "./section-summary";

const DRAFT: OfferDraft = {
  ...EMPTY_DRAFT,
  productUrl: "https://acme.example.com/pricing",
  pitch: "Invoices that chase late clients.",
  objective: "trials",
  deliverableType: "hybrid",
  flatPayCents: 20000,
  slots: 3,
  deliverables: [{ id: "a", format: "Video", quantity: 1, dueDate: "2026-12-19" }],
  usageRights: "ads",
  audienceProblem: "Freelance designers.",
  mustShow: "The dashboard.",
  mustAvoid: "No income claims.",
};

describe("sectionSummary", () => {
  it("is empty for every section of an untouched draft", () => {
    for (const section of SECTIONS) expect(sectionSummary(EMPTY_DRAFT, section.id)).toBe("");
  });

  it("summarises each section in one line", () => {
    expect(sectionSummary(DRAFT, "product")).toBe("acme.example.com · Invoices that chase late clients.");
    expect(sectionSummary(DRAFT, "goal")).toBe("Trial starts");
    expect(sectionSummary(DRAFT, "content")).toBe("Both · 1 × Video, due Sat 19 Dec 2026");
    expect(sectionSummary(DRAFT, "pay")).toBe("$200.00 · × 3 slots = $600.00 total");
    expect(sectionSummary(DRAFT, "rights")).toBe("Use it in paid ads");
    expect(sectionSummary(DRAFT, "audience")).toBe("Freelance designers.");
    expect(sectionSummary(DRAFT, "avoid")).toBe("The dashboard. · No income claims.");
  });

  it("falls back to the typed text when the link is not parseable", () => {
    expect(sectionSummary({ ...EMPTY_DRAFT, productUrl: "acme" }, "product")).toBe("acme");
  });

  it("skips a half-filled deliverable row", () => {
    const draft = { ...DRAFT, deliverables: [{ id: "a", format: "Video", quantity: 1, dueDate: "" }] };
    expect(sectionSummary(draft, "content")).toBe("Both");
  });

  it("has no summary for the locked disclosure section", () => {
    expect(sectionSummary(DRAFT, "disclosure")).toBe("");
  });
});
