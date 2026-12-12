# Statement metrics query: conversions and commercial inputs

**Status:** Existing statement query documented; proposed result additions are not implemented.

## Sole statement input query

`StatementRunRepository.loadMetrics(query: LoadMetrics): Promise<Metrics>` is the existing and sole statement input query. The statement run calls it once for each due deal in `src/server/statements/run.ts`. Do not add a second public query for conversion or commercial inputs.

Its input is the existing `LoadMetrics` type from `src/server/statements/repository.ts`:

```ts
type LoadMetrics = {
  dealId: string;
  conversionEvent: string | null;
  graceMs: number;
};
```

## Existing window derivation and behavior

The query derives eligibility from the deal and its deliverables. For each approved deliverable, the measurement window starts at `first_posted_at` and ends after the deal's `measurement_days`; the late-event cutoff is that end plus `graceMs`. A conversion must occur inside the window and be received by that cutoff. Views use the latest eligible snapshot no later than the window end plus grace. The caller does not pass independent start/end dates.

The current implementation returns `Metrics` containing deliverable view inputs and two conversion counts (`verified`, `creatorReported`). It excludes conversion rows with an exclusion reason and filters on the deal's configured conversion event. With no configured conversion event, both counts are zero.

## Proposed additions to this same query

Keep `loadMetrics` as the sole statement input query. Its eventual result should include the existing settlement inputs plus:

```ts
type StatementEvent = {
  occurredAt: Date; // UTC
  kind: "conversion" | "purchase";
  sourceLabel: string;
  counted: boolean;
  exclusionReason: string | null;
};

type ProposedStatementMetrics = Metrics & {
  paidCustomers: number; // distinct qualifying customer references after the refund hold
  netRevenueCents: number; // USD cents after known refunds and chargebacks
  events: StatementEvent[]; // no personal or customer-identifying data
};
```

These fields describe a proposed enrichment of the result returned by `loadMetrics`; `ProposedStatementMetrics` is documentation only and is not a new runtime type or query. Keep cents as integers. `paidCustomers` and `netRevenueCents` must come only from eligible verified or founder-signed purchases, never creator-reported commercial values. Conversion counts remain split by evidence class. Preserve each record's source/evidence label and exclusion reason in the event list without exposing customer references or email hashes.

## Verified gap in current implementation

The current `loadMetrics` implementation in `src/server/statements/repository.drizzle.ts` loads deliverable view metrics and aggregate conversion counts. It does not load purchases into `paidCustomers` or `netRevenueCents`, and it does not return counted/excluded event rows for the event log. Those parts remain proposed implementation work on the same query and repository interface.

## Data sources and requirements

- `conversion_events`: `occurred_at`, `received_at`, `source`, `evidence_class`, and `excluded_reason` (`src/db/schema/tracking.ts`). The query joins through `tracking_links` to the deliverable and its deal.
- `purchases`: `deal_id`, `customer_ref`, `amount_cents`, `refunded_cents`, `occurred_at`, `hold_until`, `status`, `excluded_reason`, and `evidence_class` (`src/db/schema/ledger.ts`).
- Existing metric names and types are in `src/server/domain/settlement/types.ts`.
- Requirements: PRD US-08 event attribution and US-10 statement inputs/event log; PRD §7.5.4–§7.5.6 commercial attribution; PRD §10.7.1 settlement input rules; AGENTS.md §5 and §7.

## Security and tests required when extended

Keep the query scoped to `dealId` and to the derived approved deliverable windows. Use the appropriate tenant/system database path, and return no personal identifiers. PostgreSQL-backed tests must cover window boundaries, late receipt cutoff, excluded events, duplicate customer payments, refund and chargeback handling, creator-reported commercial data exclusion, and source labels. Existing statement tests remain the source for settlement math; this query must not add another settlement implementation.
