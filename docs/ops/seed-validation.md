# Development seed validation

**Checked:** 5 December 2026. **Execution status: UNVERIFIED.** The seed was not run against PostgreSQL. The GitHub Actions `db` job uses a PostgreSQL 16 service, but its workflow step runs only `pnpm test`; it does not invoke `scripts/seed.ts`. The local workspace has no PostgreSQL client/container. The passing CI `db` job is not evidence that the seed ran.

## Column mapping checked against `src/db/schema`

| Insert in `scripts/seed.ts` | Schema definition checked | Result |
|---|---|---|
| `users (id,email,name,is_founder)` and `users (id,email,name,is_creator)` | `src/db/schema/identity.ts` → `users`: `id`, `email`, `name`, `isFounder` → `is_founder`, `isCreator` → `is_creator` | Column names exist; role flags are non-null booleans with defaults. |
| `startups (id,owner_user_id,slug,name,website_url)` | `src/db/schema/identity.ts` → `startups`: `id`, `ownerUserId` → `owner_user_id`, `slug`, `name`, `websiteUrl` → `website_url` | Column names exist; foreign key points to `users.id`. |
| `creators (id,user_id,handle,display_name)` | `src/db/schema/identity.ts` → `creators`: `id`, `userId` → `user_id`, `handle`, `displayName` → `display_name` | Column names exist; foreign key points to `users.id`; demo handle meets the schema regex. |
| `offers (id,startup_id,slug,title,product_url,objective,deliverable_type,audience_problem,must_show,no_go,platforms,usage_rights,terms,slots_total)` | `src/db/schema/offers.ts` → `offers`: all listed snake-case DB columns map to corresponding Drizzle fields | Column names exist. `platforms` is `text[]`; `usage_rights` and `terms` are `jsonb`; the omitted `status` defaults to `draft`, so the draft completeness constraint permits this row. |

The fixed demo offer title and startup name meet the minimum length checks; `signups` and `sponsored_distribution` are schema enum values; the offer has one listed platform and `slots_total = 1`. Column-name review does not prove that all application-level terms rules are satisfied or that the SQL transaction works against PostgreSQL.

## Safety and remaining verification

- The script requires `NODE_ENV=development` and exact equality between `DATABASE_URL` and `SEED_CONFIRM_DATABASE_URL`; fixed IDs and `ON CONFLICT (id) DO NOTHING` are intended to make reruns safe. These guards have not been runtime tested.
- It creates only a draft offer and uses `.invalid` email addresses. It does not publish an offer or send email.
- Before calling this verified, run it against the CI Postgres 16 service after migrations. Verify all five inserted rows, foreign keys, `draft` status and a second run that leaves counts unchanged. Capture exit code and row counts. Current CI does not invoke it; adding a CI step belongs to the CI/Backend lane.
- The seed-specific `SEED_CONFIRM_DATABASE_URL` is added by open PR #63; it is not on `origin/main` at this evidence snapshot. Do not rely on that variable existing in a merged environment until #63 lands.
