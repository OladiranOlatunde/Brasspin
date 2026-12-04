import { validateMetrics } from "@/server/domain/settlement/metrics";
import type { Metrics, Terms } from "@/server/domain/settlement/types";
import { validateTerms } from "@/server/domain/terms";

// Invalid terms or metrics fail loudly and no statement is issued (US-10). The same guard runs
// in front of the statement and the live progress meter, so the two can never disagree about
// whether an input can be settled (INV-11).
export function assertSettleable(terms: Terms, metrics: Metrics): void {
  const errors = validateTerms(terms);
  if (errors.length) throw new Error(`Invalid terms: ${errors.join("; ")}`);
  const metricErrors = validateMetrics(metrics);
  if (metricErrors.length) throw new Error(`Invalid metrics: ${metricErrors.join("; ")}`);
}

// Every amount the engine returns must be a whole number of cents it can represent exactly.
// Terms that pass validateTerms are safe integers, but a product or a sum of them may not be.
export function safeCents(value: number): number {
  if (!Number.isSafeInteger(value)) throw new Error("Settlement amount is out of range");
  return value;
}
