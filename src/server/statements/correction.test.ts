import { generateKeyPairSync, randomUUID, sign, verify, type KeyObject } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashCanonical } from "@/server/domain/canon";
import { computeSettlement, type Terms } from "@/server/domain/settlement";
import { planCorrection, verifyCorrection, type CorrectionContext } from "./correction";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");

const signStatement = (message: string) => sign(null, Buffer.from(message), privateKey).toString("base64url");
const verifier = (key: KeyObject) => (message: string, signature: string) =>
  verify(null, Buffer.from(message), key, Buffer.from(signature, "base64url"));

function fixture(): CorrectionContext {
  const terms: Terms = {
    currency: "USD", deliverablesTotal: 1, baseCents: 20_000, totalCapCents: 30_000,
    bonus: { capCents: 10_000, conversions: { event: "signup", perConversionCents: 200, maxPaidConversions: 10 } },
  };
  const inputs = {
    terms,
    metrics: {
      deliverables: [{ deliverableId: randomUUID(), approved: true, posts: [] }],
      conversions: { verified: 1, creatorReported: 0 },
    },
    decision: { acceptCreatorReported: false },
  };
  return {
    actorKind: "operator", dealId: randomUUID(), termsHash: hashCanonical(terms), canonVersion: 1,
    latest: { id: randomUUID(), version: 3, inputs, inputsHash: hashCanonical(inputs) },
    flags: [{ status: "cleared", ruleCode: "IR-10" }],
    countedVerifiedConversions: 2,
  };
}

describe("US-10 and US-11 operator correction plan", () => {
  it("advances the current version, preserves history and recomputes from the counted source", () => {
    const ctx = fixture();
    const before = structuredClone(ctx);
    const plan = planCorrection(ctx, { reason: "  Cleared duplicate flag  " }, signStatement);
    expect(ctx).toEqual(before);
    expect(plan.statement).toMatchObject({
      dealId: ctx.dealId, previousId: ctx.latest.id, version: 4, reason: "Cleared duplicate flag",
      ruleCodes: ["IR-10"], inputs: { decision: ctx.latest.inputs.decision, metrics: { conversions: { verified: 2 } } },
    });
    expect(plan.statement.settlement).toEqual(computeSettlement(ctx.latest.inputs.terms, {
      ...ctx.latest.inputs.metrics, conversions: { verified: 2, creatorReported: 0 },
    }, ctx.latest.inputs.decision));
    expect(plan.audit).toMatchObject({ actorKind: "operator", before: { version: 3 }, after: { version: 4, reason: "Cleared duplicate flag" } });
    expect(plan.requiresFreshAcknowledgement).toBe(true);
  });

  it("binds the signature to the deal, version, reason and calculated amounts", () => {
    const plan = planCorrection(fixture(), { reason: "Flag cleared" }, signStatement);
    expect(verifyCorrection(plan, verifier(publicKey))).toBe(true);
    expect(verifyCorrection(plan, verifier(generateKeyPairSync("ed25519").publicKey))).toBe(false);
    for (const patch of [{ dealId: randomUUID() }, { version: 1 }, { reason: "Other" },
      { settlement: { ...plan.statement.settlement, totalCents: 0 } }]) {
      expect(verifyCorrection({ ...plan, statement: { ...plan.statement, ...patch } }, verifier(publicKey))).toBe(false);
    }
  });

  it.each(["user", "system"] as const)("rejects %s principals", (actorKind) => {
    expect(() => planCorrection({ ...fixture(), actorKind }, { reason: "Cleared" }, signStatement)).toThrow(/operator/);
  });

  it.each([{}, { reason: "  " }, { reason: "Cleared", amount_cents: 10 }, { reason: "Cleared", actorKind: "operator" }])(
    "accepts only a nonblank reason (%j)", (body) => {
      expect(() => planCorrection(fixture(), body, signStatement)).toThrow();
    },
  );

  it("refuses missing or unresolved evidence and corrupt history", () => {
    const ctx = fixture();
    const bad: Partial<CorrectionContext>[] = [
      { flags: [] }, { flags: [{ status: "open", ruleCode: "IR-10" }] },
      { termsHash: hashCanonical({}) }, { canonVersion: -1 },
      { latest: { ...ctx.latest, inputsHash: hashCanonical({}) } },
      { countedVerifiedConversions: -1 },
    ];
    for (const patch of bad) {
      expect(() => planCorrection({ ...ctx, ...patch }, { reason: "Cleared" }, signStatement)).toThrow();
    }
  });
});
