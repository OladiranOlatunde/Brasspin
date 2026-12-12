# `/try` redirect load check

`try-redirect.js` is an external smoke/load script for a real staging `/try/{code}` route. Supply `BASE_URL` and `TRY_CODE`; it checks for a redirect, no `Set-Cookie`, zero request failures and p95 at or below 150 ms. Run it only against a dedicated staging fixture, not production.

## Local attempt, 5 December 2026

This run did not produce latency numbers. The `k6` executable is not installed, `psql`/`pg_isready` are not installed, and Docker reports no running containers. The route on `main` reads and writes through PostgreSQL and returns 503 when `DATABASE_URL` or `TRACKING_SALT_SECRET` is missing, so a local request without a database would not exercise the redirect path. Direct requests to vendor pages returned HTTP 403; I did not attempt to download k6 or a PostgreSQL image.

## Staging run

1. Deploy the app with a real PostgreSQL database in the same region and seed a dedicated test link.
2. Set `BASE_URL` to the staging origin and `TRY_CODE` to that link code. Do not place secrets in the command history.
3. Run `k6 run ops/k6/try-redirect.js` from a machine with k6 installed.
4. Record date, k6 version, region, VU count, duration, p50/p95/p99, failure rate, redirect status and cookie rate. The threshold in the script is a short smoke test, not launch-level capacity evidence.

Needs another lane: Backend/QA must provide the staging database, fixture creation and a stable test origin; ops/CI integration and k6 installation remain open.

## Run status (6 December 2026)

**Not run.** `k6` is not installed in the agent environment (`which k6` printed nothing), and nothing was installed. No latency number exists. Release gate item H-02 (`/try/[code]` p95 ≤ 150 ms) stays **open**. Run it from a machine with k6 against a staging redirect fixture, from a US and an EU location (OQ-64 default), and record the fields in step 4.
