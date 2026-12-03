import { describe, expect, it } from "vitest";
import { draftToOfferView } from "./draft-to-view";
import { EMPTY_DRAFT, type OfferDraft } from "./offer-draft";

const FILLED: OfferDraft = {
  ...EMPTY_DRAFT,
  pitch: "  Invoices that chase late clients.  ",
  objective: "signups",
  deliverableType: "ugc_production",
  flatPayCents: 20000,
  slots: 3,
  deliverables: [{ id: "x", format: "Video", quantity: 2, dueDate: "2026-12-19" }],
  usageRights: "repost",
  audienceProblem: " Freelancers. ",
};

describe("draftToOfferView", () => {
  it("copies the draft fields and trims text", () => {
    const view = draftToOfferView(FILLED);
    expect(view.pitch).toBe("Invoices that chase late clients.");
    expect(view.payCents).toBe(20000);
    expect(view.slotsTotal).toBe(3);
    expect(view.slotsLeft).toBe(3);
    expect(view.deliverables).toEqual([{ format: "Video", quantity: 2, dueDate: "2026-12-19" }]);
    expect(view.audienceProblem).toBe("Freelancers.");
    expect(view.status).toBe("live");
  });

  it("does not leak draft-only row ids into the view", () => {
    expect(draftToOfferView(FILLED).deliverables[0]).not.toHaveProperty("id");
  });

  it("leaves unset fields null for a half-filled draft", () => {
    const view = draftToOfferView(EMPTY_DRAFT);
    expect(view.payCents).toBeNull();
    expect(view.objective).toBeNull();
    expect(view.deliverableType).toBeNull();
    expect(view.usageRights).toBeNull();
    expect(view.deliverables).toEqual([]);
  });

  it("never shows fewer than one slot", () => {
    expect(draftToOfferView({ ...EMPTY_DRAFT, slots: 0 }).slotsTotal).toBe(1);
    expect(draftToOfferView({ ...EMPTY_DRAFT, slots: Number.NaN }).slotsTotal).toBe(1);
  });
});
