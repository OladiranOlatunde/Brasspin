# Backend Engineer 2 handover — statement metrics query documentation

**Status:** Existing statement query documented; proposed result additions are not implemented.

## Requirement IDs

- US-08: conversion attribution and labelled event records.
- US-10: statement inputs and anonymized event log.
- F-24: verified commercial attribution.

## Changed files

- `docs/api/conversion-pay-query.md` — documents `StatementRunRepository.loadMetrics(query: LoadMetrics): Promise<Metrics>` as the sole query, its existing derived deliverable windows, and proposed additions to its result.

## Behaviour and boundaries

The current query returns deliverable view metrics and aggregate conversion counts. The document identifies the verified gaps: purchases are not loaded into `paidCustomers` or `netRevenueCents`, and counted/excluded labelled event rows are not returned. It proposes enriching the existing result, with no second query interface, and leaves settlement calculation and deal transitions to their owners.

## Evidence reviewed

- PRD US-08, US-10, §7.5.4–§7.5.6, and §10.7.1.
- `src/server/domain/settlement/types.ts` for the existing metric shape.
- `src/db/schema/tracking.ts` for conversion event fields.
- `src/db/schema/ledger.ts` for purchase and refund fields.
- `src/server/statements/repository.drizzle.ts` for the current statement metric loader.
- `src/server/statements/repository.ts` and `src/server/statements/run.ts` for the existing query signature and call site.

## Verification

- `XDG_DATA_HOME=/tmp/brasspin-pnpm-data pnpm lint` — exit 0.
- `XDG_DATA_HOME=/tmp/brasspin-pnpm-data pnpm typecheck` — exit 0.
- `XDG_DATA_HOME=/tmp/brasspin-pnpm-data DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/brasspin_test pnpm test` — 216 files passed, 1 skipped; 8,787 passed, 8 expected failures, 118 todo.
- `XDG_DATA_HOME=/tmp/brasspin-pnpm-data DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/brasspin_test pnpm exec vitest run tests/db` — 4 files passed; 88 passed, 1 expected failure.
- The local runner required a temporary `allowBuilds` setting for the already-locked esbuild packages. That file and generated lockfile changes were removed/restored before staging; no dependency/config changes are included.
- Section 14 level: locally verified documentation change; not pushed, CI verified, reviewed, or merged.

## Open implementation work

Extend the existing `loadMetrics` result on its current statement run read path, preserve the derived approved deliverable windows, and add real-Postgres tests for the documented eligibility and anonymization rules. No second query interface is needed.
