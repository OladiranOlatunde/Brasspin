import type { Terms, TermsIssue } from "@/server/domain/terms";

// Founder ruling (8 Dec 2026, OQ-S4): terms that pay on a metric with no verified source are
// blocked at offer publish, at invite creation and acceptance, and at application acceptance,
// instead of settling at 0. Pure: no I/O.
//
// UNBLOCKING IS ONE EDIT: when a verified or founder-signed source exists for a metric (the signed
// ingest events of PR #173), `hasVerifiedSource` returns true for it. Nothing else changes.

// The metrics a performance ladder can pay on. views and conversions are measured by the platform
// itself (platform metric snapshots, pixel or signed server events); customers and revenue arrive
// only from a verified or founder-signed source (D-17, IR-21).
export const LADDER_METRICS = ["views", "conversions", "customers", "revenue"] as const;
export type LadderMetric = (typeof LADDER_METRICS)[number];

export const UNVERIFIED_METRIC_SOURCE = "unverified_metric_source";

export function hasVerifiedSource(metric: LadderMetric): boolean {
  switch (metric) {
    case "views":
    case "conversions":
      return true;
    case "customers":
    case "revenue":
      return false;
  }
}

// The metrics the terms pay on, in a fixed order.
export function metricsInTerms(terms: Terms): LadderMetric[] {
  return LADDER_METRICS.filter((metric) => terms.bonus[metric] !== undefined);
}

export const unverifiedMetrics = (terms: Terms): LadderMetric[] =>
  metricsInTerms(terms).filter((metric) => !hasVerifiedSource(metric));

// One issue per blocked metric. The message names the metric and never an amount.
export function unverifiedSourceIssues(terms: Terms): TermsIssue[] {
  return unverifiedMetrics(terms).map((metric) => ({
    field: `terms.bonus.${metric}`,
    rule: UNVERIFIED_METRIC_SOURCE,
    message: `The ${metric} bonus cannot be used yet: there is no verified source for ${metric}. Remove it to continue.`,
  }));
}
