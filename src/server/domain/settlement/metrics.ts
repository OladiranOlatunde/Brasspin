import type { Metrics } from "@/server/domain/settlement/types";

const isCount = (value: unknown): boolean => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

// Not in Appendix E (PRD gap GAP-11, no founder decision yet). Metrics come from tracking and
// the platforms, so a bug upstream can hand over a negative, fractional or NaN number. A
// fractional count times a per-conversion amount is not whole cents, and a negative one lowers
// the pay, so the engine refuses to compute rather than produce a statement from them. Returns
// plain-language problems, empty when the metrics can be settled.
export function validateMetrics(metrics: Metrics): string[] {
  const errors: string[] = [];
  if (!Array.isArray(metrics.deliverables)) return ["metrics.deliverables must be a list"];

  metrics.deliverables.forEach((deliverable, d) => {
    if (typeof deliverable.approved !== "boolean") errors.push(`metrics.deliverables[${d}].approved must be true or false`);
    if (!Array.isArray(deliverable.posts)) {
      errors.push(`metrics.deliverables[${d}].posts must be a list`);
      return;
    }
    deliverable.posts.forEach((post, p) => {
      if (!isCount(post.views)) errors.push(`metrics.deliverables[${d}].posts[${p}].views must be a non-negative integer`);
    });
  });

  const conversions = metrics.conversions;
  if (!conversions || !isCount(conversions.verified)) errors.push("metrics.conversions.verified must be a non-negative integer");
  if (!conversions || !isCount(conversions.creatorReported)) {
    errors.push("metrics.conversions.creatorReported must be a non-negative integer");
  }
  if (metrics.paidCustomers !== undefined && !isCount(metrics.paidCustomers)) {
    errors.push("metrics.paidCustomers must be a non-negative integer");
  }
  if (metrics.netRevenueCents !== undefined && !isCount(metrics.netRevenueCents)) {
    errors.push("metrics.netRevenueCents must be a non-negative integer");
  }
  return errors;
}
