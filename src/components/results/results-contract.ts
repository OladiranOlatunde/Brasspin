import { z } from "zod";

// PROPOSED CONTRACT (Frontend, 7 Dec 2026): no route or docs/api page exists yet for results or ingest, so this file is
// the shape the screens are built against. Backend 2 to confirm or change it; the screens read only through these
// schemas, so a change lands here and in the tests. Paths proposed:
//   GET  /api/v1/offers/{offerId}/results     -> resultsSchema        (founder who owns the offer)
//   POST /api/v1/offers/{offerId}/winner      -> body winnerInputSchema, answers resultsSchema (Idempotency-Key)
//   GET  /api/v1/measurement                  -> ingestStatusSchema   (founder, for their startup)
//   POST /api/v1/measurement/check            -> installCheckSchema   (Idempotency-Key; "have you seen an event since I pressed?")
// Every figure carries its source; the screen never labels a number more strongly than its source says (PRD 9.3.1).

export const SOURCES = ["youtube_api", "link_page", "pixel", "server_event", "stripe", "creator_reported"] as const;
export type Source = (typeof SOURCES)[number];

export const LEVELS = ["content", "engagement", "traffic", "acquisition", "commercial"] as const;
export type Level = (typeof LEVELS)[number];

const count = z.number().int().nonnegative();

export const stageSchema = z.object({
  level: z.enum(LEVELS),
  count,
  source: z.enum(SOURCES),
  // True only when the source is one the platform can check (YouTube API, pixel or server event, Stripe). Creator-reported is never verified.
  verified: z.boolean(),
  // Link-page figures are lower bounds (PRD 9.3.1).
  lower_bound: z.boolean(),
  // Commercial stage only: net revenue in integer cents.
  net_revenue_cents: count.nullable().optional(),
});

export const creatorRowSchema = z.object({
  creator_id: z.string().min(1),
  // The deal this creator worked under, for the rebook link.
  deal_id: z.string().min(1),
  name: z.string().min(1),
  angle: z.string().nullable(),
  format: z.string().nullable(),
  views: count.nullable(),
  views_source: z.enum(SOURCES).nullable(),
  views_verified: z.boolean(),
  clicks: count,
  signups: count,
  customers: count,
  // Integer cents, or null when the denominator is too small (fewer than three customers) to state one.
  cost_per_customer_cents: count.nullable(),
});

export const resultsSchema = z.object({
  offer_title: z.string(),
  startup_name: z.string(),
  // "measuring": no stage has data yet. "ready": at least one stage has data.
  state: z.enum(["measuring", "ready"]),
  // The day the first results email is due, for the empty state.
  first_email_on: z.string().nullable(),
  // The amount paid divided by signups, integer cents, floored. Null until there is at least one signup.
  cost_per_signup_cents: count.nullable(),
  cost_basis_signups: count,
  provisional: z.boolean(),
  stages: z.array(stageSchema),
  // The biggest drop-off between two stages, or null when no pair has enough data.
  leak: z.object({ from: z.enum(LEVELS), to: z.enum(LEVELS) }).nullable(),
  creators: z.array(creatorRowSchema),
  winner_creator_id: z.string().nullable(),
  winner_notes: z.string().max(500).nullable(),
});
export type Results = z.infer<typeof resultsSchema>;
export type Stage = z.infer<typeof stageSchema>;
export type CreatorRow = z.infer<typeof creatorRowSchema>;

export const winnerInputSchema = z.strictObject({ creator_id: z.string().min(1), notes: z.string().max(500).nullable() });

export const DROP_REASONS = ["origin_mismatch", "bad_signature", "clock_skew", "rate_limited", "too_large", "unknown_site"] as const;
export type DropReason = (typeof DROP_REASONS)[number];

export const ingestStatusSchema = z.object({
  // not_installed: no site registered. waiting: registered, no event yet. connected: at least one event seen.
  state: z.enum(["not_installed", "waiting", "connected"]),
  // The public site key and the script address the snippet uses. Neither is a secret; the signing secret is never in this reply.
  site_key: z.string().nullable(),
  script_url: z.string().nullable(),
  domains: z.array(z.string()),
  first_ping_at: z.string().nullable(),
  last_event_at: z.string().nullable(),
  counted: count,
  // Events refused in the last window_days, by reason. Visible to the founder (ruling 3).
  dropped: z.array(z.object({ reason: z.enum(DROP_REASONS), count })),
  dropped_total: count,
  window_days: z.number().int().positive(),
});
export type IngestStatus = z.infer<typeof ingestStatusSchema>;

export const installCheckSchema = z.object({
  seen: z.boolean(),
  seen_at: z.string().nullable(),
  // A check opens a short window; after it the founder starts a new one.
  expired: z.boolean().optional(),
});
export type InstallCheck = z.infer<typeof installCheckSchema>;
