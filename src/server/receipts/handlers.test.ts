import { describe, expect, it } from "vitest";
import { buildReceipt } from "@/server/domain/receipt";
import { createReceiptHandlers } from "@/server/receipts/handlers";
import type { ReceiptForDeal, ReceiptRepository } from "@/server/receipts/repository";
import { createReceiptService } from "@/server/receipts/service";

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const FOUNDER_USER = "11111111-1111-4111-8111-111111111111";
const STRANGER = "99999999-9999-4999-8999-999999999990";
const DEAL = "77777777-7777-4777-8777-777777777777";
const OTHER_DEAL = "77777777-7777-4777-8777-777777777778";

const built = buildReceipt(
  {
    dealId: DEAL,
    termsHash: "h",
    settlementId: "88888888-8888-4888-8888-888888888888",
    settlementVersion: 1,
    totalCents: 5000,
    settlementIssuedAt: new Date("2026-12-01T00:00:00.000Z"),
    paidMarkedAt: new Date("2026-12-02T00:00:00.000Z"),
    method: "wise",
  },
  "acknowledged",
  new Date("2026-12-03T00:00:00.000Z"),
);

const found: ReceiptForDeal = {
  dealId: DEAL,
  creatorUserId: CREATOR_USER,
  founderUserId: FOUNDER_USER,
  parties: { startupName: "Acme", creatorHandle: "maya", creatorDisplayName: "Maya" },
  receipt: {
    id: "99999999-9999-4999-8999-999999999999",
    dealId: DEAL,
    payload: built.payload,
    contentHash: built.contentHash,
    canonVersion: built.canonVersion,
    isPublic: false,
    allowSearchEngines: false,
    showSpend: false,
    voidedAt: null,
    createdAt: new Date("2026-12-03T00:00:00.000Z"),
  },
};

const repo = (rows: ReceiptForDeal[]): ReceiptRepository => ({ findForDeal: async (id) => rows.find((row) => row.dealId === id) ?? null });
const handlers = (userId: string | null, rows: ReceiptForDeal[] = [found]) =>
  createReceiptHandlers({ service: createReceiptService({ repo: repo(rows) }), getUserId: async () => userId });
const get = () => new Request(`https://app.example.com/api/v1/deals/${DEAL}/receipt`);

describe("GET /deals/{id}/receipt", () => {
  it("both parties get 200, never cached, with the whole receipt and no reference or email", async () => {
    for (const userId of [CREATOR_USER, FOUNDER_USER]) {
      const response = await handlers(userId).get(get(), DEAL);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      const text = JSON.stringify(await response.json());
      expect(text).toContain('"total_cents":5000');
      expect(text).not.toMatch(/reference|email/i);
    }
  });

  it("no session is 401", async () => {
    const response = await handlers(null).get(get(), DEAL);
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("cross-tenant: a stranger gets the same 404 as an unknown deal and a deal without a receipt", async () => {
    const stranger = await handlers(STRANGER).get(get(), DEAL);
    const unknown = await handlers(CREATOR_USER).get(get(), OTHER_DEAL);
    const without = await handlers(CREATOR_USER, [{ ...found, receipt: null }]).get(get(), DEAL);
    for (const response of [stranger, unknown, without]) {
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
    const bodies = await Promise.all([stranger, unknown, without].map(async (r) => ((await r.json()) as { error: { code: string; message: string } }).error));
    expect(new Set(bodies.map((b) => `${b.code}:${b.message}`)).size).toBe(1);
  });

  it("a malformed deal id is 404 before any lookup", async () => {
    expect((await handlers(CREATOR_USER).get(get(), "not-a-uuid")).status).toBe(404);
  });
});
