import { describe, expect, it } from "vitest";
import type { StatementRow } from "@/server/domain/statement-view";
import { createStatementReadHandlers } from "@/server/statement-read/handlers";
import type { DealForStatement, StatementReadRepository } from "@/server/statement-read/repository";
import { createStatementReadService } from "@/server/statement-read/service";

const FOUNDER = "11111111-1111-4111-8111-111111111111";
const CREATOR = "44444444-4444-4444-8444-444444444444";
const STRANGER = "99999999-9999-4999-8999-999999999999";
const DEAL = "00000000-0000-4000-8000-000000000001";

const deal: DealForStatement = { dealId: DEAL, status: "statement_issued", creatorUserId: CREATOR, founderUserId: FOUNDER };
const row = (version: number): StatementRow => ({
  version,
  issuedAt: new Date("2026-12-01T10:00:00.000Z"),
  termsHash: "a".repeat(64),
  inputsHash: "b".repeat(64),
  lines: [{ code: "BASE", label: "Base pay for approved deliverables", cents: 20_000 }],
  baseCents: 20_000,
  bonusCents: 0,
  totalCents: 20_000,
  excludedWouldAddCents: 0,
  revisionReason: null,
});

function setup(rows: StatementRow[] = [], user: string | null = FOUNDER) {
  const repo: StatementReadRepository = {
    findDealForStatement: async (id) => (id === DEAL ? deal : null),
    listStatements: async () => rows,
  };
  return createStatementReadHandlers({ service: createStatementReadService({ repo }), getUserId: async () => user });
}
const req = () => new Request(`https://app.test/api/v1/deals/${DEAL}/statement`);

describe("GET /deals/{id}/statement", () => {
  it("answers 200 with versions [] before a statement is issued", async () => {
    const res = await setup([]).get(req(), DEAL);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deal_id: DEAL, status: "statement_issued", currency: "USD", versions: [] });
  });

  it("returns every version, oldest first, to the founder and to the creator", async () => {
    for (const user of [FOUNDER, CREATOR]) {
      const res = await setup([row(2), row(1)], user).get(req(), DEAL);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { versions: { version: number; total_cents: number }[] };
      expect(body.versions.map((v) => v.version)).toEqual([1, 2]);
      expect(body.versions[0]?.total_cents).toBe(20_000);
    }
  });

  it("is never cached", async () => {
    const res = await setup().get(req(), DEAL);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
  });

  it("answers a non-party and an unknown deal with the same 404 body", async () => {
    const stranger = await setup([row(1)], STRANGER).get(req(), DEAL);
    const unknown = await setup([row(1)], STRANGER).get(req(), "00000000-0000-4000-8000-0000000000ff");
    expect(stranger.status).toBe(404);
    expect(unknown.status).toBe(404);
    const a = (await stranger.json()) as { error: { code: string; message: string } };
    const b = (await unknown.json()) as { error: { code: string; message: string } };
    expect({ code: a.error.code, message: a.error.message }).toEqual({ code: b.error.code, message: b.error.message });
    expect(stranger.headers.get("cache-control")).toBe("private, no-store");
    expect(JSON.stringify(a)).not.toContain("20000");
  });

  it("answers a malformed deal id with 404", async () => {
    expect((await setup().get(req(), "not-a-uuid")).status).toBe(404);
  });

  it("answers 401 when nobody is signed in", async () => {
    const res = await setup([row(1)], null).get(req(), DEAL);
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("unauthorized");
  });
});
