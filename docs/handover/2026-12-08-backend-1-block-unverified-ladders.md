# Backend 1 handover, 8 Dec 2026: block customer and revenue ladders (OQ-S4)

Lane: Backend 1. Base: `main` (b22e0de at branch time). Founder ruling, 8 Dec 2026: terms that pay on a metric with no verified source are blocked instead of settling at 0.

## Changed
- `src/server/domain/settlement/verified-source.ts` (new, pure): `LADDER_METRICS`, `hasVerifiedSource(metric)`, `metricsInTerms`, `unverifiedMetrics`, `unverifiedSourceIssues(terms)`, `UNVERIFIED_METRIC_SOURCE`. views and conversions: true. customers and revenue: false. **Unblocking is one edit** to `hasVerifiedSource` once a verified source exists (signed ingest events, PR #173, not on main; no dependency on it here).
- Block sites (HTTP 422 `validation_error`, `details[]` entry `{ field: "terms.bonus.<metric>", rule: "unverified_metric_source", message }`; the message names the metric, carries no amount; the entry is listed first, before other term issues):
  - offer publish: `src/server/offers/service.ts` (replaces the old hard-coded `commercial_source not_verified` refusal; that refusal applied to any commercial ladder, so publish already blocked, now with the stable rule).
  - application accept: `src/server/applications/service.ts` (founder accept creates the deal).
  - invite create and invite accept: `src/server/invites/service.ts`. Accept checks the invite's frozen `termsSnapshot`, after the replay branch (an already-accepted deal is not affected) and before `ensureCreator` (a refusal leaves no creator profile).
- `docs/architecture/open-questions.md`: OQ-S4 rewritten (block exists; statement-run pay-0 is defence in depth).
- No money logic, no settlement function, no migration, no new dependency changed.

## Tests (observed)
- `src/server/domain/settlement/verified-source.test.ts` (new, 11): state table of every metric kind, property test over every subset of metrics.
- `src/server/offers/service.test.ts`: publish blocked for customers and revenue, with and without a commercial source; error shape; both metrics named; views publishes; conversions unaffected by the new rule; nothing changed (status, audit).
- `src/server/applications/handlers.test.ts`: accept blocked (422, exact details, no deal, slot not taken); views plus conversions accepted; already-accepted deal returns 200 after the offer's terms change.
- `src/server/invites/service.db.test.ts` (real Postgres): create blocked (no invite row); accept of a blocked snapshot (no deal, no creator, no slot, invite stays pending); replay of an accepted invite unaffected.
- `pnpm lint`: clean. `pnpm typecheck`: clean. `pnpm test` without DATABASE_URL: 174 files passed, 1 skipped; 7926 passed, 7 expected fail, 118 todo. With DATABASE_URL (Postgres 16, own database): 199 files passed, 1 skipped; 8271 passed, 9 expected fail, 118 todo.

## Notes and risks
- Offers already live with a customers or revenue ladder cannot exist (publish already refused them), so no data is stranded. A deal accepted earlier with such terms keeps them; the statement run still pays 0 on those ladders (defence in depth).
- The conversion pixel check at publish is unchanged and separate from this rule.
- The founder may want the block surfaced in the offer builder UI copy (`/content`); not done here (backend only).

## Next steps
When #173 lands and a verified source per offer exists, change `hasVerifiedSource` (it may need the offer as a second argument) and flip the `EXPECTED` table in `verified-source.test.ts`; then pass `paidCustomers` and `netRevenueCents` to the statement run (OQ-S4).
