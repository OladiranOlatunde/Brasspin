import { describe, expect, it } from "vitest";
import { draftKey, parseDraft, serializeDraft } from "./draft-storage";
import { EMPTY_DRAFT, type OfferDraft } from "./offer-draft";

const FILLED: OfferDraft = {
  productUrl: "https://acme.example.com",
  pitch: "Invoices that chase late clients for you.",
  objective: "trials",
  deliverableType: "hybrid",
  flatPayCents: 12345,
  slots: 4,
  deliverables: [{ id: "a", format: "Video", quantity: 2, dueDate: "2026-12-19" }],
  usageRights: "ads",
  audienceProblem: "Freelance designers.",
  mustShow: "The dashboard.",
  mustAvoid: "Nothing in particular",
};

describe("draft storage", () => {
  it("round-trips a draft exactly", () => {
    expect(parseDraft(serializeDraft(FILLED))).toEqual(FILLED);
    expect(parseDraft(serializeDraft(EMPTY_DRAFT))).toEqual(EMPTY_DRAFT);
  });

  it("keys by user and draft with the bp_ prefix", () => {
    expect(draftKey("u1", "d1")).toBe("bp_offer_draft:u1:d1");
  });

  it.each([null, "", "not json", "null", "42", '"text"', "[]", "{}", '{"v":2,"draft":{}}', '{"v":1}', '{"v":1,"draft":null}'])(
    "returns null for %j",
    (raw) => {
      expect(parseDraft(raw)).toBeNull();
    },
  );

  it("drops values of the wrong type instead of trusting them", () => {
    const raw = JSON.stringify({
      v: 1,
      draft: {
        productUrl: 5,
        objective: "not_an_objective",
        deliverableType: { evil: true },
        usageRights: "forever",
        flatPayCents: "12",
        slots: 2.5,
        deliverables: "nope",
        audienceProblem: null,
      },
    });
    expect(parseDraft(raw)).toEqual(EMPTY_DRAFT);
  });

  it("rejects fractional or negative money so a float never re-enters the form", () => {
    for (const bad of [12.5, -100, Number.NaN, null, "100"]) {
      const parsed = parseDraft(JSON.stringify({ v: 1, draft: { flatPayCents: bad } }));
      expect(parsed?.flatPayCents).toBeNull();
    }
  });

  it("keeps only well-formed deliverable rows and caps their number", () => {
    const rows = [
      { id: "ok", format: "Post", quantity: 1, dueDate: "2026-12-20" },
      { id: 7, format: "bad id", quantity: 1, dueDate: "2026-12-20" },
      null,
      "x",
      { id: "noqty", format: "Post" },
    ];
    expect(parseDraft(JSON.stringify({ v: 1, draft: { deliverables: rows } }))?.deliverables).toEqual([
      { id: "ok", format: "Post", quantity: 1, dueDate: "2026-12-20" },
    ]);
    const many = Array.from({ length: 80 }, (_, i) => ({ id: String(i), format: "P", quantity: 1, dueDate: "" }));
    expect(parseDraft(JSON.stringify({ v: 1, draft: { deliverables: many } }))?.deliverables).toHaveLength(30);
  });

  it("truncates absurdly long strings", () => {
    const huge = "a".repeat(100_000);
    const parsed = parseDraft(JSON.stringify({ v: 1, draft: { productUrl: huge, audienceProblem: huge } }));
    expect(parsed?.productUrl.length).toBeLessThanOrEqual(2000);
    expect(parsed?.audienceProblem.length).toBeLessThanOrEqual(5000);
  });

  it("stores form values only", () => {
    const keys = Object.keys(JSON.parse(serializeDraft(FILLED)).draft);
    expect(keys.sort()).toEqual(Object.keys(EMPTY_DRAFT).sort());
  });
});
