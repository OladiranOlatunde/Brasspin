# Development seed validation

**Checked:** 5 December 2026. **Execution status: partly verified on 6 December 2026 (see the last section). Original 5 December status: UNVERIFIED.** The seed was not run against PostgreSQL. The GitHub Actions `db` job uses a PostgreSQL 16 service, but its workflow step runs only `pnpm test`; it does not invoke `scripts/seed.ts`. The local workspace has no PostgreSQL client/container. The passing CI `db` job is not evidence that the seed ran.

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

## Run against a real Postgres (6 December 2026)

Environment: PostgreSQL 16 (Debian package, local cluster), an empty database, migrations `0000` to `0005` applied with `psql`, connected as the `postgres` superuser. Every migration applied with no error.

1. **`scripts/seed.ts` as written does not run against a standard Postgres.** `node --experimental-strip-types scripts/seed.ts` with `NODE_ENV=development` and `SEED_CONFIRM_DATABASE_URL` equal to `DATABASE_URL` exited 1 and printed only `Development seed failed`. A temporary copy that printed the error showed: `Error connecting to database: TypeError: fetch failed`. The script uses `@neondatabase/serverless`, which talks HTTP to a Neon endpoint, not the Postgres wire protocol. It can work only against Neon (or a Neon-compatible proxy). It cannot run in the CI `db` job's Postgres service. The script also swallows the real error message, which hides this kind of failure.
2. **The five SQL statements themselves are correct.** I extracted the five insert statements from the file and ran them in one transaction with `psql`. Exit code 0. Row counts after the first run: `users` 2, `startups` 1, `creators` 1, `offers` 1. The offer's `status` is `draft` and `slots_total` is 1. A second run exited 0 and the counts were unchanged (2, 1, 1, 1): the `ON CONFLICT (id) DO NOTHING` reruns are safe.
3. **Not tested:** the safety guards (`NODE_ENV`, URL equality) beyond seeing that the script refuses nothing it should accept; a run as the least-privilege `bp_app` role (the grants are in `0004`); and `tsx`, which is not installed in this repository (`pnpm exec tsx` fails), so no `package.json` script runs the seed today.

## What needs deciding

- Make the seed work on plain Postgres by using the `pg` package (already an approved dev dependency) and print the real error in development. That is a change to a script and a lockfile check, so Backend owns it. Or document the seed as Neon-only. Nothing was changed here.


## Seed on plain Postgres (7 December 2026, B-0)

`scripts/seed.ts` now uses a `pg` client and one real transaction (begin, five inserts, commit; rollback on error). In development it prints the real error name and message, never the URL. It still refuses to run unless `NODE_ENV=development` and `SEED_CONFIRM_DATABASE_URL` equals `DATABASE_URL`.

Run it against an empty local Postgres with the migrations applied:

```bash
NODE_ENV=development DATABASE_URL=postgres://postgres:pw@localhost:5432/brasspin_dev SEED_CONFIRM_DATABASE_URL=postgres://postgres:pw@localhost:5432/brasspin_dev node --experimental-strip-types scripts/seed.ts
```

Observed on 7 December 2026 (PostgreSQL 16, empty database, migrations `0000` onward applied with `psql`): run 1 exit 0, counts users 2, startups 1, creators 1, offers 1; run 2 exit 0, counts unchanged; a wrong `SEED_CONFIRM_DATABASE_URL` exits 1 with "Explicit development database confirmation required". Not tested: a run as the `bp_app` role, and CI does not run the seed.
