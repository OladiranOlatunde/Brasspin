# Staging on Render: runbook and record sheet

**Status: NOT DONE.** Nothing below has been run on Render. The agent that wrote this has no Render account, no k6 binary and no R2 credentials, so every "Record" cell is empty on purpose. The founder (or whoever holds the Render account) does the steps and fills the cells. Scripts were tested locally only; each says what was and was not tested.

Decision of record: ADR-033 Option A, accepted 7 December 2026 (Render paid web service and Postgres, Vercel Pro rejected). Prices in ADR-033 were read on 5 December and were not confirmed at checkout.

## What I built and tested here

| Item | File | Tested how | Not tested |
|---|---|---|---|
| Tick caller that prints one JSON log line per call | `ops/cron/tick-call.sh` | Ran against a local stand-in HTTP server: 200 with the right bearer secret gave exit 0 and a valid JSON line; a wrong secret gave 401, exit 1; quotes in the body did not break the JSON | The real app's `/api/cron/tick`; Render's cron runner |
| Weekly backup to R2 | `ops/backup/weekly-backup.sh` | `BACKUP_DRY_RUN=1` against local PostgreSQL 16 produced a custom-format dump (96 KB); `pg_restore --list` showed 36 table-data entries | The R2 upload; a full restore into a clean database; Render's image having `pg_dump` and `aws` |
| Blueprint example | `docs/ops/render.example.yaml` | `bash` and YAML read only | Render's schema, plan names, prices |

## Steps (founder)

Do each step, then fill its Record row. Take screenshots of the Render dashboard for rows marked (S).

### 1. Create the database
1. Render dashboard, New, PostgreSQL. Name `brasspin-staging-db`, region chosen with OQ-64, plan: the 1 GB tier.
2. Open the database page and find the **recovery** setting. Write down exactly what it says about point-in-time recovery and the retention window (S).
3. Create the app role: run `drizzle/0004_app_role_grants.sql` instructions (`ALTER ROLE bp_app LOGIN PASSWORD ...`). Keep `DATABASE_URL` (app role) and `DATABASE_MIGRATION_URL` (owner) separate.

| Record | Value |
|---|---|
| Plan name and monthly price shown at checkout | |
| RAM, CPU, storage | |
| Region | |
| Point-in-time recovery available on this plan? Retention (days) | |
| Date checked | |

### 2. Create the web service
1. New, Web Service from the GitHub repository, branch `main`. Build `corepack enable && pnpm install --frozen-lockfile && pnpm build`, start `pnpm start`.
2. Set environment variables from `.env.example` (all of them for the services on `main` at the time). Secrets are entered in the dashboard only.
3. Run migrations with `pnpm db:migrate` using `DATABASE_MIGRATION_URL`. Record which migration number ran last.
4. Open `/` and `/sign-in`. Confirm `/offers` returns 404 once the flags are in (ADR-036).

| Record | Value |
|---|---|
| Plan name and monthly price | |
| RAM and CPU | |
| Memory use idle and during the k6 run (dashboard metrics) | |
| Build time | |
| Deploy URL | |

### 3. Tick (every 5 minutes) and proof
1. New, Cron Job, schedule `*/5 * * * *`, command `bash ops/cron/tick-call.sh`, env `APP_ORIGIN` and `CRON_SECRET` (same secret as the web service, at least 32 characters).
2. Wait for two runs. Open the cron job's logs.
3. **Proof = two consecutive log lines in the cron log**, each like `{"event":"cron.tick_call","started":"...","http_status":200,"report":"..."}`, about five minutes apart (S). Also do one manual run with a **wrong** secret and confirm `http_status":401`.
4. Note: the app itself prints nothing on a successful tick (only errors). The caller's line is the proof. Backend can add a `tick.completed` log line if you want the server side too.

| Record | Value |
|---|---|
| Cron job plan and monthly price | |
| Time of the two proof lines | |
| `http_status` in each | |
| Wrong-secret test result | |

### 4. Weekly backup to R2
1. Cloudflare R2: create a private bucket, then a token scoped to **that bucket only**.
2. In Postgres create a read-only role for backups (`GRANT pg_read_all_data`), and use its URL as `BACKUP_DATABASE_URL`.
3. New, Cron Job `0 3 * * 0` (or the example's `17 3 * * 0`), command `bash ops/backup/weekly-backup.sh`, with the five variables listed in the script header. Run it once by hand.
4. **Restore drill (S.13):** download the dump, `createdb restore_test`, `pg_restore --no-owner -d restore_test <file>`, then count rows in `users` and `offers`. Record the time it took (RTO) and the age of the dump (RPO).

| Record | Value |
|---|---|
| R2 object key and size after the first run | |
| Restore: time taken, tables restored, row counts | |
| RPO and RTO achieved against the targets (24 h and 8 h) | |

### 5. k6 (H-02): `/try/[code]` p95 at or under 150 ms
1. On a machine that has k6 (`k6 version`), use `ops/k6/try-redirect.js` from #66 (merge it first). Set `BASE_URL` to staging and `TRY_CODE` to a seeded tracking code.
2. Run it once from a US location and once from an EU location (OQ-64 default: time to first byte of the 302). Cloud VMs in each region are fine.
3. Do **not** run against production. Do not change the script's thresholds to pass.

| Record | US | EU |
|---|---|---|
| Machine, region, k6 version | | |
| VUs and duration | | |
| p50, p95, p99 (ms) | | |
| Failure rate | | |
| Redirect status and cookie rate | | |
| Pass (p95 at or under 150 ms)? | | |

### 6. Polar sandbox
Follow `docs/ops/polar-setup.md` section 6. That file lists the exact products and the webhook. **The products do not exist yet**, so nothing is recorded here until the founder creates them. When they exist, add each product id (names only, no secrets) to the table below.

| Record | Value |
|---|---|
| Campaign Pass product created (date) | |
| Founding Annual Pass product created (date) | |
| Webhook URL registered and test delivery result | |
| Sandbox test 1 to 6 results | |

## Founder inputs still missing (8 December 2026)

Nothing in steps 1 to 6 can start without these. Each is a thing only the founder can create or approve.

| # | Input | Needed for | Status |
|---|---|---|---|
| 1 | Render account (billing on) | Steps 1 to 4: database, web service, tick cron, backup cron | MISSING |
| 2 | Cloudflare R2: account endpoint (`https://<account>.r2.cloudflarestorage.com`), one private bucket, one token scoped to that bucket (access key id and secret) | Step 4 and S.13 restore drill | MISSING |
| 3 | `BACKUP_DATABASE_URL`: a read-only Postgres role (`GRANT pg_read_all_data`) on the staging database | Step 4 | MISSING until the database in step 1 exists |
| 4 | Polar sandbox: Campaign Pass and Founding Annual Pass products created, plus the sandbox access token and webhook secret | Step 6, and Backend 2's webhook check | MISSING |
| 5 | `bp_system`: a second database login for row-level security, with its own password, and `DATABASE_SYSTEM_URL` set on the web service (ADR-042) | RLS slice 1b | PENDING founder OK; do not create it yet |
| 6 | A machine with k6 in the US and one in the EU | Step 5 | MISSING (no k6 in the agent environment) |
| 7 | App secrets set in the Render dashboard (every `sync: false` key in `render.example.yaml`; generate each with `openssl rand -base64 32`) | Step 2 | MISSING |

## What was measured here on 8 December 2026 (local PostgreSQL 16, main at b22e0de)

| Check | Result |
|---|---|
| `pnpm db:migrate` on an empty database | Applied cleanly. 12 migrations recorded (0000 to 0011), 41 tables in `public`. |
| `BACKUP_DRY_RUN=1 bash ops/backup/weekly-backup.sh` | Wrote a 115,102-byte custom-format dump. `pg_restore --list` shows 42 table-data entries. |
| Restore into a clean database with `pg_restore --no-owner` | Ran with no errors. 41 tables restored, `users` count 2 (matches the 2 rows inserted), `offers` 0. Whole backup plus restore took 1 second on an almost empty database; this says nothing about RTO on real data. |
| Reachability from the agent environment | `registry.npmjs.org` answers 200. `api.render.com`, `dashboard.render.com`, `sandbox-api.polar.sh`, `api.cloudflare.com` give no response (proxy blocks them), so no vendor step can be run from here. |

NOT RUN: anything on Render, the R2 upload, k6 (no binary), the Polar sandbox, Lighthouse, DNS checks.

## After the steps
Report each filled table to the Architect so the matching rows in `docs/architecture/go-no-go-2026-12-14.md` (H-01, H-02, H-03, S-13) can move to MET with this evidence.
