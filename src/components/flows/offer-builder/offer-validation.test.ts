import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, RAIL_SEGMENTS, type OfferDraft } from "./offer-draft";
import {
  firstInvalidField,
  hasValue,
  isHttpsUrl,
  readyCount,
  readySegments,
  sectionOfField,
  sectionStatus,
  validateOffer,
  validateRow,
} from "./offer-validation";

const TODAY = "2026-12-02";

const VALID: OfferDraft = {
  productUrl: "https://acme.example.com",
  pitch: "Invoices that chase late clients for you.",
  objective: "signups",
  deliverableType: "sponsored_distribution",
  flatPayCents: 20000,
  slots: 3,
  deliverables: [{ id: "a", format: "Video", quantity: 1, dueDate: "2026-12-19" }],
  usageRights: "none",
  audienceProblem: "Freelance designers who hate chasing invoices.",
  mustShow: "The dashboard sending a reminder in real time.",
  mustAvoid: "No income claims.",
};

function withDraft(patch: Partial<OfferDraft>): OfferDraft {
  return { ...VALID, ...patch };
}

describe("validateOffer", () => {
  it("accepts a complete offer", () => {
    expect(validateOffer(VALID, TODAY)).toEqual({});
    expect(readyCount({})).toBe(8);
  });

  it("flags every required field on an empty draft but not the optional pitch", () => {
    const errors = validateOffer(EMPTY_DRAFT, TODAY);
    expect(Object.keys(errors).sort()).toEqual(
      [
        "audienceProblem",
        "deliverableType",
        "deliverables",
        "flatPay",
        "mustAvoid",
        "mustShow",
        "objective",
        "productUrl",
        "usageRights",
      ].sort(),
    );
    expect(errors.pitch).toBeUndefined();
    expect(readyCount(errors)).toBe(0);
  });

  describe("product link (ob.err.url)", () => {
    it.each(["http://acme.example.com", "acme.example.com", "javascript:alert(1)", "ftp://acme.example.com", "https://", "https://localhost", "https://user:pw@acme.example.com", "https://acme example.com", ""])(
      "rejects %j",
      (productUrl) => {
        expect(validateOffer(withDraft({ productUrl }), TODAY).productUrl).toBe("ob.err.url");
      },
    );

    it.each(["https://acme.example.com", "https://acme.example.com/path?x=1", "  https://a.io  "])(
      "accepts %j",
      (productUrl) => {
        expect(validateOffer(withDraft({ productUrl }), TODAY).productUrl).toBeUndefined();
      },
    );

    it("isHttpsUrl never throws on junk", () => {
      for (const junk of ["", " ", "//", "https:", "https://[", "\u0000", "https://" + "a".repeat(5000)]) {
        expect(() => isHttpsUrl(junk)).not.toThrow();
      }
    });
  });

  describe("pitch (optional, 10 to 140 characters when given)", () => {
    it("allows an empty pitch", () => {
      expect(validateOffer(withDraft({ pitch: "" }), TODAY).pitch).toBeUndefined();
    });

    it.each([
      ["x".repeat(9), "ob.err.pitch"],
      ["x".repeat(10), undefined],
      ["x".repeat(140), undefined],
      ["x".repeat(141), "ob.err.pitch"],
    ])("%#: length boundaries", (pitch, expected) => {
      expect(validateOffer(withDraft({ pitch }), TODAY).pitch).toBe(expected);
    });
  });

  describe("pay (ob.err.pay.min, ob.err.pay.cap, C-16, C-17)", () => {
    it.each([
      [null, "ob.err.required"],
      [0, "ob.err.pay.min"],
      [2499, "ob.err.pay.min"],
      [2500, undefined],
      [1_000_000, undefined],
      [1_000_001, "ob.err.pay.cap"],
    ])("flat pay %s cents gives %s", (flatPayCents, expected) => {
      expect(validateOffer(withDraft({ flatPayCents }), TODAY).flatPay).toBe(expected);
    });
  });

  describe("slots (ob.err.slots, C-14)", () => {
    it.each([
      [0, "ob.err.slots"],
      [1, undefined],
      [10, undefined],
      [11, "ob.err.slots"],
      [-1, "ob.err.slots"],
      [2.5, "ob.err.slots"],
      [Number.NaN, "ob.err.slots"],
    ])("%s slots gives %s", (slots, expected) => {
      expect(validateOffer(withDraft({ slots }), TODAY).slots).toBe(expected);
    });
  });

  describe("deliverables and dates (ob.err.dates.past, C-35)", () => {
    const row = (dueDate: string) => ({ id: "r", format: "Video", quantity: 1, dueDate });

    it("needs at least one deliverable", () => {
      expect(validateOffer(withDraft({ deliverables: [] }), TODAY).deliverables).toBe("ob.err.deliverables");
    });

    it.each([
      ["2026-12-02", "ob.err.dates.past"],
      ["2026-12-04", "ob.err.dates.past"],
      ["2026-12-05", undefined],
      ["2027-01-01", undefined],
      ["2026-11-01", "ob.err.dates.past"],
      ["", "ob.err.deliverables"],
      ["2026-02-30", "ob.err.deliverables"],
      ["12/19/2026", "ob.err.deliverables"],
    ])("due %j gives %s", (dueDate, expected) => {
      expect(validateOffer(withDraft({ deliverables: [row(dueDate)] }), TODAY).deliverables).toBe(expected);
    });

    it("measures the lead time across a month and year boundary", () => {
      expect(validateOffer(withDraft({ deliverables: [row("2027-01-03")] }), "2026-12-31").deliverables).toBeUndefined();
      expect(validateOffer(withDraft({ deliverables: [row("2027-01-02")] }), "2026-12-31").deliverables).toBe(
        "ob.err.dates.past",
      );
    });

    it("rejects a blank format or a zero quantity with the deliverables message", () => {
      expect(validateOffer(withDraft({ deliverables: [{ ...row("2026-12-19"), format: " " }] }), TODAY).deliverables).toBe(
        "ob.err.deliverables",
      );
      expect(validateOffer(withDraft({ deliverables: [{ ...row("2026-12-19"), quantity: 0 }] }), TODAY).deliverables).toBe(
        "ob.err.deliverables",
      );
    });

    it("reports per-row errors", () => {
      expect(validateRow({ id: "r", format: "", quantity: 1.5, dueDate: "2026-12-03" }, TODAY)).toEqual({
        format: "ob.err.required",
        quantity: "ob.err.required",
        dueDate: "ob.err.dates.past",
      });
    });

    it("rejects more deliverables than C-18 allows", () => {
      const many = Array.from({ length: 31 }, (_, i) => ({ ...row("2026-12-19"), id: String(i) }));
      expect(validateOffer(withDraft({ deliverables: many }), TODAY).deliverables).toBe("ob.err.deliverables");
    });
  });

  describe("text fields", () => {
    it.each([
      [19, "ob.err.audience"],
      [20, undefined],
      [400, undefined],
      [401, "ob.err.audience"],
    ])("audience of %s characters gives %s", (length, expected) => {
      expect(validateOffer(withDraft({ audienceProblem: "a".repeat(length) }), TODAY).audienceProblem).toBe(expected);
    });

    it("counts trimmed characters, so padding cannot satisfy the minimum", () => {
      expect(validateOffer(withDraft({ audienceProblem: `   ${"a".repeat(10)}   ` }), TODAY).audienceProblem).toBe(
        "ob.err.audience",
      );
    });

    it("needs something to show and something to avoid", () => {
      const errors = validateOffer(withDraft({ mustShow: "  ", mustAvoid: "" }), TODAY);
      expect(errors.mustShow).toBe("ob.err.show");
      expect(errors.mustAvoid).toBe("ob.err.avoid");
    });

    it("accepts 'Nothing in particular' as the avoid answer", () => {
      expect(validateOffer(withDraft({ mustAvoid: "Nothing in particular" }), TODAY).mustAvoid).toBeUndefined();
    });
  });

  it("needs a goal, a publisher and usage rights", () => {
    const errors = validateOffer(withDraft({ objective: null, deliverableType: null, usageRights: null }), TODAY);
    expect(errors.objective).toBe("ob.err.objective");
    expect(errors.deliverableType).toBe("ob.err.required");
    expect(errors.usageRights).toBe("ob.err.rights");
  });

  it("is deterministic and does not mutate the draft", () => {
    const snapshot = JSON.stringify(EMPTY_DRAFT);
    expect(validateOffer(EMPTY_DRAFT, TODAY)).toEqual(validateOffer(EMPTY_DRAFT, TODAY));
    expect(JSON.stringify(EMPTY_DRAFT)).toBe(snapshot);
  });
});

describe("firstInvalidField", () => {
  it("returns null when valid", () => {
    expect(firstInvalidField({})).toBeNull();
  });

  it("returns the first field in screen order", () => {
    expect(firstInvalidField(validateOffer(EMPTY_DRAFT, TODAY))).toBe("productUrl");
    expect(firstInvalidField({ usageRights: "ob.err.rights", flatPay: "ob.err.pay.min" })).toBe("flatPay");
  });
});

describe("progress rail", () => {
  it("has eight segments (PRD US-01)", () => {
    expect(RAIL_SEGMENTS).toHaveLength(8);
    expect(readySegments({})).toHaveLength(8);
  });

  it("fills segments as fields become valid", () => {
    const partial = withDraft({ productUrl: "", objective: null });
    expect(readyCount(validateOffer(partial, TODAY))).toBe(6);
  });

  it("does not count an invalid pitch against the rail", () => {
    expect(readyCount(validateOffer(withDraft({ pitch: "short" }), TODAY))).toBe(8);
  });
});

describe("the blank first deliverable row", () => {
  it("is not a value, but is not a valid deliverable either", () => {
    const draft = withDraft({ deliverables: [{ id: "first", format: "", quantity: 1, dueDate: "" }] });
    expect(hasValue(draft, "deliverables")).toBe(false);
    expect(validateOffer(draft, TODAY).deliverables).toBe("ob.err.deliverables");
    expect(sectionStatus(draft, validateOffer(draft, TODAY), "content")).toBe("in-progress");
  });

  it("counts as a value once a format or a date is typed", () => {
    expect(hasValue(withDraft({ deliverables: [{ id: "a", format: "V", quantity: 1, dueDate: "" }] }), "deliverables")).toBe(true);
    expect(hasValue(withDraft({ deliverables: [{ id: "a", format: "", quantity: 1, dueDate: "2026-12-20" }] }), "deliverables")).toBe(true);
  });
});

describe("section status", () => {
  it("is empty for an untouched draft, in progress with a value, done when valid", () => {
    const empty = validateOffer(EMPTY_DRAFT, TODAY);
    expect(sectionStatus(EMPTY_DRAFT, empty, "pay")).toBe("empty");
    const typing = withDraft({ flatPayCents: 100 });
    expect(sectionStatus(typing, validateOffer(typing, TODAY), "pay")).toBe("in-progress");
    expect(sectionStatus(VALID, {}, "pay")).toBe("done");
  });

  it("does not count the default slot count as a value", () => {
    expect(hasValue(EMPTY_DRAFT, "slots")).toBe(false);
  });

  it("treats the locked disclosure section as done", () => {
    expect(sectionStatus(EMPTY_DRAFT, validateOffer(EMPTY_DRAFT, TODAY), "disclosure")).toBe("done");
  });

  it("marks the product section done with only a valid link (pitch is optional)", () => {
    const draft = withDraft({ pitch: "" });
    expect(sectionStatus(draft, validateOffer(draft, TODAY), "product")).toBe("done");
  });

  it("puts every field in exactly one section", () => {
    for (const field of ["productUrl", "pitch", "objective", "deliverableType", "flatPay", "slots", "deliverables", "usageRights", "audienceProblem", "mustShow", "mustAvoid"] as const) {
      expect(() => sectionOfField(field)).not.toThrow();
    }
    expect(sectionOfField("slots")).toBe("pay");
    expect(sectionOfField("deliverableType")).toBe("content");
  });
});
