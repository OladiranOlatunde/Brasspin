import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { verifyCanonicalHash } from "@/server/domain/canon";
import {
  buildReceipt,
  partyReceiptView,
  publicReceiptView,
  type ReceiptBasis,
  type ReceiptParties,
  type StoredReceipt,
} from "@/server/domain/receipt";

const BASIS: ReceiptBasis = {
  dealId: "77777777-7777-4777-8777-777777777777",
  termsHash: "a".repeat(64),
  settlementId: "88888888-8888-4888-8888-888888888888",
  settlementVersion: 2,
  totalCents: 12_345,
  settlementIssuedAt: new Date("2026-12-01T10:00:00.000Z"),
  paidMarkedAt: new Date("2026-12-02T10:00:00.000Z"),
  method: "wise",
};
const COMPLETED = new Date("2026-12-03T10:00:00.000Z");
const PARTIES: ReceiptParties = { startupName: "Acme Tools", creatorHandle: "maya-makes", creatorDisplayName: "Maya" };

function stored(overrides: Partial<StoredReceipt> = {}): StoredReceipt {
  const built = buildReceipt(BASIS, "acknowledged", COMPLETED);
  return {
    id: "99999999-9999-4999-8999-999999999999",
    dealId: BASIS.dealId,
    payload: built.payload,
    contentHash: built.contentHash,
    canonVersion: built.canonVersion,
    isPublic: false,
    allowSearchEngines: false,
    showSpend: false,
    voidedAt: null,
    createdAt: COMPLETED,
    ...overrides,
  };
}

describe("buildReceipt", () => {
  it("holds deal id, terms hash, settlement id and version, total cents, dates and method", () => {
    const { payload } = buildReceipt(BASIS, "acknowledged", COMPLETED);
    expect(payload).toEqual({
      payload_version: 1,
      deal_id: BASIS.dealId,
      terms_hash: BASIS.termsHash,
      settlement_id: BASIS.settlementId,
      settlement_version: 2,
      total_cents: 12_345,
      method: "wise",
      resolution: "acknowledged",
      settlement_issued_at: "2026-12-01T10:00:00.000Z",
      paid_marked_at: "2026-12-02T10:00:00.000Z",
      completed_at: "2026-12-03T10:00:00.000Z",
    });
  });

  it("is deterministic and the hash verifies; any change to the payload breaks it", () => {
    const a = buildReceipt(BASIS, "acknowledged", COMPLETED);
    const b = buildReceipt({ ...BASIS }, "acknowledged", new Date(COMPLETED));
    expect(a).toEqual(b);
    expect(verifyCanonicalHash(a.payload, a.contentHash, a.canonVersion)).toBe(true);
    expect(verifyCanonicalHash({ ...a.payload, total_cents: 1 }, a.contentHash, a.canonVersion)).toBe(false);
  });

  it("records which exit issued it", () => {
    expect(buildReceipt(BASIS, "dispute_resolved_by_creator", COMPLETED).payload.resolution).toBe("dispute_resolved_by_creator");
  });

  it("refuses a total that is not whole cents (NaN, negative), a bad version, a bad date, an unknown resolution", () => {
    expect(() => buildReceipt({ ...BASIS, totalCents: Number.NaN }, "acknowledged", COMPLETED)).toThrow();
    expect(() => buildReceipt({ ...BASIS, totalCents: -1 }, "acknowledged", COMPLETED)).toThrow();
    expect(() => buildReceipt({ ...BASIS, settlementVersion: 0 }, "acknowledged", COMPLETED)).toThrow();
    expect(() => buildReceipt(BASIS, "acknowledged", new Date("nope"))).toThrow();
    expect(() => buildReceipt(BASIS, "founder_resolved" as never, COMPLETED)).toThrow();
  });

  it("property: no reference, email or handle can reach the payload, whatever else rides on the input", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 8, maxLength: 40 }).map((s) => `SECRET<${s}>`),
        fc.string({ minLength: 8, maxLength: 40 }).map((s) => `mail.${s.replace(/\s/g, "")}@example.com`),
        fc.string({ minLength: 8, maxLength: 40 }).map((s) => `@handle-${s}`),
        fc.integer({ min: 0, max: 100_000_000 }),
        fc.constantFrom("paypal", "wise", "bank", "stripe", "other", null),
        (reference, email, handle, totalCents, method) => {
          const hostile = { ...BASIS, totalCents, method, reference, email, handle, creatorHandle: handle } as ReceiptBasis;
          const { payload } = buildReceipt(hostile, "acknowledged", COMPLETED);
          const text = JSON.stringify(payload);
          expect(text).not.toContain(reference);
          expect(text).not.toContain(email);
          expect(text).not.toContain(handle);
          for (const key of Object.keys(payload)) expect(key).not.toMatch(/reference|email|handle/i);
        },
      ),
    );
  });
});

describe("partyReceiptView", () => {
  it("shows the parties the whole receipt, with the exact total even when show_spend is off", () => {
    const view = partyReceiptView(stored(), PARTIES);
    expect(view.payload.total_cents).toBe(12_345);
    expect(view.hash_matches).toBe(true);
    expect(view.status).toBe("issued");
    expect(view.show_spend).toBe(false);
  });

  it("reports a payload that no longer matches its hash, and a withdrawn receipt", () => {
    const tampered = stored();
    tampered.payload = { ...tampered.payload, total_cents: 1 };
    expect(partyReceiptView(tampered, PARTIES).hash_matches).toBe(false);
    expect(partyReceiptView(stored({ voidedAt: COMPLETED }), PARTIES).status).toBe("withdrawn");
  });

  it("never carries a reference or an email", () => {
    const text = JSON.stringify(partyReceiptView(stored(), PARTIES));
    expect(text).not.toMatch(/reference|email|@example/i);
  });
});

describe("publicReceiptView privacy (is_public, show_spend, allow_search_engines)", () => {
  it("is_public false: nothing is shown, whatever the other two flags say", () => {
    for (const showSpend of [true, false]) {
      for (const allowSearchEngines of [true, false]) {
        expect(publicReceiptView(stored({ isPublic: false, showSpend, allowSearchEngines }), PARTIES)).toBeNull();
      }
    }
  });

  it("is_public true, show_spend false: no amount anywhere in the view", () => {
    const view = publicReceiptView(stored({ isPublic: true }), PARTIES);
    expect(view).not.toBeNull();
    expect(JSON.stringify(view)).not.toMatch(/total|12345|123\.45|cents/i);
    expect(view).not.toHaveProperty("total_cents");
  });

  it("is_public true, show_spend true: the exact total shows", () => {
    expect(publicReceiptView(stored({ isPublic: true, showSpend: true }), PARTIES)).toMatchObject({ status: "issued", total_cents: 12_345 });
  });

  it("allow_search_engines controls robots, and only that", () => {
    expect(publicReceiptView(stored({ isPublic: true, allowSearchEngines: false }), PARTIES)).toMatchObject({ robots: "noindex" });
    expect(publicReceiptView(stored({ isPublic: true, allowSearchEngines: true }), PARTIES)).toMatchObject({ robots: "index" });
  });

  it("a public receipt never shows the deal id, terms hash, settlement, method, reference or email", () => {
    for (const showSpend of [true, false]) {
      const text = JSON.stringify(publicReceiptView(stored({ isPublic: true, showSpend, allowSearchEngines: true }), PARTIES));
      expect(text).not.toContain(BASIS.dealId);
      expect(text).not.toContain(BASIS.termsHash);
      expect(text).not.toContain(BASIS.settlementId);
      expect(text).not.toContain("wise");
      expect(text).not.toMatch(/reference|email|@example|settlement|method/i);
    }
  });

  it("a withdrawn public receipt says so and nothing else", () => {
    expect(publicReceiptView(stored({ isPublic: true, showSpend: true, voidedAt: COMPLETED }), PARTIES)).toEqual({
      id: "99999999-9999-4999-8999-999999999999",
      status: "withdrawn",
    });
  });

  it("property: for any flags the public view leaks no amount unless show_spend, and no index unless allowed", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), fc.integer({ min: 0, max: 1_000_000_000 }), (isPublic, showSpend, allow, cents) => {
        const receipt = stored({ isPublic, showSpend, allowSearchEngines: allow });
        receipt.payload = { ...receipt.payload, total_cents: cents };
        const view = publicReceiptView(receipt, PARTIES);
        if (!isPublic) {
          expect(view).toBeNull();
          return;
        }
        expect(view).not.toBeNull();
        expect(view !== null && "total_cents" in view).toBe(showSpend);
        expect(view !== null && "robots" in view && view.robots === "index").toBe(allow);
      }),
    );
  });
});
