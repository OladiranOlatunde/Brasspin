// The "Create offer (draft)" request body from PRD 10.6.3, as a fresh object each call so a
// test can change it freely.
export function validCreateBody(): Record<string, unknown> {
  return {
    title: "Make 5 short videos showing how Acme saves 3 hours a week",
    product_url: "https://example.com",
    objective: "signups",
    deliverable_type: "sponsored_distribution",
    platforms: ["youtube", "tiktok"],
    audience_problem: "Solo founders waste hours on invoicing.",
    must_show: "The invoice created in under 60 seconds.",
    no_go: "No claims about tax advice.",
    angle_cards: [{ hook: "I stopped sending invoices manually", reference_url: null }],
    usage_rights: { organic_repost: true, paid_ads_days: 0, spark_code: false, cross_post: true, collab_post: false },
    terms: {
      currency: "USD",
      deliverablesTotal: 5,
      baseCents: 50000,
      totalCapCents: 100000,
      bonus: {
        capCents: 50000,
        views: {
          mode: "best_deliverable_only",
          minViewsGate: 1000,
          tiers: [
            { thresholdViews: 100000, amountCents: 10000 },
            { thresholdViews: 250000, amountCents: 25000 },
            { thresholdViews: 500000, amountCents: 50000 },
          ],
        },
      },
    },
    measurement_days: 14,
    attribution_days: 14,
    slots_total: 2,
    deliverable_schedule: [{ seq: 1, due_at: "2026-12-28T12:00:00Z" }],
    require_draft_link: false,
    link_mode: "wrapper",
  };
}
