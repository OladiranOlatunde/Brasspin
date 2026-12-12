import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { LATE_EVENT_GRACE_HOURS } from "@/config/constants";
import type { Database } from "@/db/client";
import { auditLog, creators, deals, integrityFlags, settlements, startups } from "@/db/schema";
import { canonicalFor, verifyCanonicalHash } from "@/server/domain/canon";
import { INTEGRITY_FLAG_STATUSES, METRIC_VERIFICATIONS, POST_PLATFORMS } from "@/server/domain/enums";
import { termsSchema } from "@/server/domain/terms";
import { can } from "@/server/policy/can";
import { planCorrection, verifyCorrection, type CorrectionContext } from "./correction";
import { createDrizzleStatementRunRepository } from "./repository.drizzle";

const count = z.int().nonnegative();
const inputsSchema = z.strictObject({
  terms: termsSchema,
  decision: z.strictObject({ acceptCreatorReported: z.boolean() }),
  metrics: z.strictObject({
    conversions: z.strictObject({ verified: count, creatorReported: count }),
    deliverables: z.array(z.strictObject({
      deliverableId: z.string(), approved: z.boolean(),
      posts: z.array(z.strictObject({ platform: z.enum(POST_PLATFORMS), views: count, verification: z.enum(METRIC_VERIFICATIONS) })),
    })),
    paidCustomers: count.optional(),
    netRevenueCents: count.optional(),
  }),
});

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

// Both writers lock the same deal first. Read the current version in a separate query
// after getting the lock so a concurrent acknowledgement cannot target a stale version.
async function lockCurrent(tx: Tx, dealId: string) {
  const [deal] = await tx.select({
    status: deals.status, termsHash: deals.termsHash, termsSnapshot: deals.termsSnapshot,
    canonVersion: deals.canonVersion, creatorUserId: creators.userId, founderUserId: startups.ownerUserId,
  }).from(deals).innerJoin(creators, eq(creators.id, deals.creatorId))
    .innerJoin(startups, eq(startups.id, deals.startupId)).where(eq(deals.id, dealId)).for("update", { of: deals });
  if (!deal) return null;
  const [latest] = await tx.select().from(settlements).where(eq(settlements.dealId, dealId))
    .orderBy(desc(settlements.version)).limit(1);
  return { deal, latest };
}

// Internal workflow only. actorKind and userId come from authentication, never request JSON.
// The key owner supplies signing and verification. No application credential is reused.
export function createCorrectionService(db: Database, keys: {
  sign: (message: string) => string;
  verify: (message: string, signature: string) => boolean;
}) {
  return {
    async issue(actorKind: CorrectionContext["actorKind"], input: {
      dealId: string; previousId: string; requestId: string; body: unknown;
    }) {
      if (actorKind !== "operator") return "forbidden";
      const { dealId, previousId, requestId } = input;
      return db.transaction(async (tx) => {
        const current = await lockCurrent(tx, dealId);
        if (!current) return "not_found";
        const { deal, latest } = current;
        if (deal.status !== "completed" || !latest || latest.id !== previousId) return "conflict";
        const { termsHash, canonVersion } = deal;
        if (latest.termsHash !== termsHash || latest.canonVersion !== canonVersion ||
            !verifyCanonicalHash(deal.termsSnapshot, termsHash, canonVersion)) return "conflict";
        const inputs = inputsSchema.parse(latest.inputs);
        const conversionEvent = inputs.terms.bonus.conversions?.event;
        if (!conversionEvent) return "conflict";
        const flags = await tx.select({ ruleCode: integrityFlags.ruleCode, status: integrityFlags.status })
          .from(integrityFlags).where(and(eq(integrityFlags.entityType, "deal"), eq(integrityFlags.entityId, dealId)))
          .for("share");
        if (!flags.length || flags.some((flag) => flag.status !== "cleared")) return "conflict";
        const metrics = await createDrizzleStatementRunRepository(tx).loadMetrics({
          dealId, conversionEvent, graceMs: LATE_EVENT_GRACE_HOURS * 3_600_000,
        });
        // US-10: a previously held conversion cleared. A decrease requires a separate decision.
        if (metrics.conversions.verified <= inputs.metrics.conversions.verified) return "conflict";
        const plan = planCorrection({
          actorKind, dealId, termsHash, canonVersion, latest: { ...latest, inputs },
          flags: flags.map((flag) => ({ ...flag, status: z.enum(INTEGRITY_FLAG_STATUSES).parse(flag.status) })),
          countedVerifiedConversions: metrics.conversions.verified,
        }, input.body, keys.sign);
        if (!verifyCorrection(plan, keys.verify)) throw new Error("Invalid statement signature.");
        const { statement, audit, signature } = plan;
        const { version, settlement } = statement;
        const [inserted] = await tx.insert(settlements).values({
          dealId, version, termsHash, canonVersion, inputs: statement.inputs, inputsHash: settlement.inputsHash,
          lines: settlement.lines, baseCents: settlement.baseCents, bonusCents: settlement.bonusCents,
          totalCents: settlement.totalCents, excludedWouldAddCents: settlement.excludedCreatorReportedWouldAddCents,
          // GET statement exposes this field. The operator reason and rule codes stay in audit.
          revisionReason: "integrity_correction",
        }).returning({ id: settlements.id });
        if (!inserted) throw new Error("Missing correction version.");
        await tx.insert(auditLog).values({
          ...audit, requestId, after: { ...audit.after, previousId, settlementId: inserted.id, signature },
        });
        return "issued";
      });
    },

    async acknowledge(userId: string, input: { dealId: string; settlementId: string; requestId: string }) {
      const { dealId, settlementId, requestId } = input;
      return db.transaction(async (tx) => {
        const current = await lockCurrent(tx, dealId);
        if (!current || !can({ id: userId }, "deal:read", current.deal)) return "not_found";
        const { deal, latest } = current;
        if (deal.creatorUserId !== userId) return "forbidden";
        if (deal.status !== "completed" || !latest || latest.id !== settlementId || latest.version < 2) return "conflict";
        const history = await tx.select({ action: auditLog.action, after: auditLog.after })
          .from(auditLog).where(and(eq(auditLog.entityType, "deal"), eq(auditLog.entityId, dealId)));
        const record = history.find((row) => row.action === "statement.integrity_correction" && row.after?.settlementId === settlementId);
        if (!record) return "conflict";
        const proof = z.object({
          reason: z.string(), ruleCodes: z.array(z.string()), previousId: z.uuid(), signature: z.string(),
        }).parse(record.after);
        const { termsHash, canonVersion, version, inputsHash, baseCents, bonusCents, totalCents, lines } = latest;
        const statement = {
          dealId, termsHash, canonVersion, version, inputs: inputsSchema.parse(latest.inputs),
          previousId: proof.previousId, reason: proof.reason, ruleCodes: proof.ruleCodes,
          settlement: { inputsHash, baseCents, bonusCents, totalCents, lines, excludedCreatorReportedWouldAddCents: latest.excludedWouldAddCents },
        };
        if (!keys.verify(canonicalFor(canonVersion)(statement), proof.signature)) return "conflict";
        const action = "statement.correction_acknowledged";
        if (!history.some((row) => row.action === action && row.after?.settlementId === settlementId)) {
          await tx.insert(auditLog).values({
            actorKind: "user", actorUserId: userId, action, entityType: "deal", entityId: dealId,
            requestId, after: { settlementId, version, inputsHash },
          });
        }
        return "acknowledged";
      });
    },
  };
}
