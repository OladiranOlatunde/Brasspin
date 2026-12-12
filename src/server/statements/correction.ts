import { z } from "zod";
import { canonicalFor, verifyCanonicalHash } from "@/server/domain/canon";
import type { AUDIT_ACTOR_KINDS, INTEGRITY_FLAG_STATUSES } from "@/server/domain/enums";
import { computeSettlement } from "@/server/domain/settlement";
import type { StatementRunPlan } from "@/server/domain/settlement/statement-run";
import { termsSchema } from "@/server/domain/terms";

// Trusted server facts only. Authentication must supply actorKind. The repository must
// select the latest version and its deal's flags and recount verified conversions.
// The operator supplies only the reason. This planner cannot issue a payment or a receipt.
export type CorrectionContext = {
  actorKind: (typeof AUDIT_ACTOR_KINDS)[number];
  dealId: string;
  termsHash: string;
  canonVersion: number;
  latest: {
    id: string;
    version: number;
    inputs: Extract<StatementRunPlan, { kind: "issue" }>["inputs"];
    inputsHash: string;
  };
  flags: { status: (typeof INTEGRITY_FLAG_STATUSES)[number]; ruleCode: string }[];
  countedVerifiedConversions: number;
};

const request = z.strictObject({ reason: z.string().trim().min(1) });

// US-10, ADR-015 and ADR-030. Prepare a correction after flags clear. Never accept
// replacement terms, a different founder decision or a money adjustment in the request.
export function planCorrection(ctx: CorrectionContext, body: unknown, sign: (message: string) => string) {
  if (ctx.actorKind !== "operator") throw new Error("Only an operator can correct a statement.");
  const { reason } = request.parse(body);
  const { latest, termsHash, canonVersion, flags, dealId } = ctx;
  if (!flags.length || flags.some((flag) => flag.status !== "cleared" || !flag.ruleCode.trim())) {
    throw new Error("A correction requires cleared integrity rules.");
  }
  if (!verifyCanonicalHash(latest.inputs, latest.inputsHash, canonVersion) ||
      !verifyCanonicalHash(latest.inputs.terms, termsHash, canonVersion)) {
    throw new Error("Statement history does not match its hashes.");
  }
  const terms = termsSchema.parse(latest.inputs.terms);
  const { decision, metrics: prior } = latest.inputs;
  const metrics = {
    ...prior,
    conversions: { ...prior.conversions, verified: ctx.countedVerifiedConversions },
  };
  const settlement = computeSettlement(terms, metrics, decision);
  const version = latest.version + 1;
  const ruleCodes = [...new Set(flags.map((flag) => flag.ruleCode))].sort();
  const statement = {
    dealId, previousId: latest.id, version, reason, ruleCodes, termsHash, canonVersion,
    inputs: { terms, metrics, decision }, settlement,
  };
  const signature = sign(canonicalFor(canonVersion)(statement));
  if (!signature.trim()) throw new Error("The correction was not signed.");
  return {
    statement, signature,
    requiresFreshAcknowledgement: true,
    audit: {
      actorKind: ctx.actorKind,
      action: "statement.integrity_correction",
      entityType: "deal",
      entityId: dealId,
      before: { version: latest.version },
      after: { version, reason, ruleCodes, inputsHash: settlement.inputsHash },
    },
  };
}

export function verifyCorrection(
  plan: Pick<ReturnType<typeof planCorrection>, "statement" | "signature">,
  verify: (message: string, signature: string) => boolean,
): boolean {
  return verify(canonicalFor(plan.statement.canonVersion)(plan.statement), plan.signature);
}
