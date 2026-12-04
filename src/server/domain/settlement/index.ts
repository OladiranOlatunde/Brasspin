import { createHash } from "node:crypto";
import { canonical } from "@/server/domain/settlement/canonical";
import { computeBreakdown } from "@/server/domain/settlement/compute";
import type { Decision, Metrics, Settlement, Terms } from "@/server/domain/settlement/types";

// The settlement engine (PRD 10.7, Appendix E): a pure function, one implementation, used by the
// statement, the earnings simulator and the live progress meter. No I/O, no clock, no randomness,
// no LLM. Same inputs always give the same output.

export { escalatorProgress } from "@/server/domain/settlement/ladders";
export { validateMetrics } from "@/server/domain/settlement/metrics";
export { validateTerms } from "@/server/domain/terms";
export { computeBreakdown } from "@/server/domain/settlement/compute";
export type * from "@/server/domain/settlement/types";

// Throws on invalid terms or metrics. The hash makes this the server-side statement entry
// point: node:crypto does not bundle for the browser, so browser code that only needs the lines
// calls computeBreakdown, which is the same math without the hash.
export function computeSettlement(terms: Terms, metrics: Metrics, decision: Decision): Settlement {
  return {
    ...computeBreakdown(terms, metrics, decision),
    inputsHash: createHash("sha256").update(canonical({ terms, metrics, decision })).digest("hex"),
  };
}
