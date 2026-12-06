# Hosting options research

> **Position of record (6 December 2026).** This page is background research. The recommendation is in [ADR-033](../adr/ADR-033-hosting-recommendation.md): **Option A, a Render paid web service plus Render Postgres (about $13 a month), with an external cron call for the tick. Vercel Pro is rejected** (founder constraint, 5 December). The founder has not yet chosen (OQ-78). Release gate item H-01 in [release-gate.md](../architecture/release-gate.md) tracks the decision. Prices below were read on 5 December and are not confirmed at checkout. Where this page and ADR-033 differ, ADR-033 governs.

**Checked:** 5 December 2026

**Purpose:** shortlist low-cost hosting candidates for Brasspin's Next.js app, PostgreSQL, five-minute authenticated tick and `/try/{code}` redirect. This is research, not a hosting decision. Founder approval is still required under O-19.

## What the product requires

- **Requirement — commercial use:** the plan terms must permit a commercial product. Vercel Hobby does not meet this requirement. Its terms limit Hobby to personal, non-commercial use, and its Cron Jobs are limited to daily schedules. Treat Hobby as a rejected option and a launch risk if anyone proposes putting Brasspin on it.
- **Requirement — scheduled work:** a scheduler must invoke the tick at least every five minutes. The caller must authenticate; the tick route must reject an absent or incorrect secret. A schedule alone does not authenticate the request.
- **Requirement — redirect:** `/try/{code}` must return a 302 with p95 below 150 ms. This is an end-to-end deployment measurement, not a capability that any vendor pricing page guarantees.
- **Requirement — database:** runtime uses PostgreSQL with the restricted `bp_app` role. Migrations use the separate owner connection. Co-locate app and database in one region where possible.
- **Requirement — cost:** compare app compute, PostgreSQL, scheduled job, bandwidth, storage and any minimum monthly spend. Vercel Pro was rejected by the founder on cost and is not a recommendation here.

## Candidate comparison

| Candidate | Next.js and PostgreSQL shape | Five-minute authenticated tick | `/try` p95 under 150 ms | Cost evidence as of this review |
|---|---|---|---|---|
| **Render, paid small services** | Node web service for Next.js plus Render PostgreSQL. Keep both in the same region. | A Render Cron Job can run a command on a cron schedule. The command can call the app route with a bearer secret stored in the job's environment; the app must validate it. Confirm the minimum schedule interval and available job sizes on the live plan before choosing. | Plausible candidate with a warm paid web service and a same-region database. Not proven: no deployed app or latency test was available. | Current prices and free-plan limits could not be retrieved. Do not treat any remembered or search-summary price as verified. |
| **Railway, usage-billed services** | Node service for Next.js plus a PostgreSQL service. Keep app and database in the same region. | Railway documents cron-scheduled services. A scheduled command can call the tick with an environment-stored bearer secret, which the app must validate. Confirm that the selected plan allows a five-minute schedule and that the cron process exits after each run. | Plausible candidate while compute remains warm and the database is nearby. No p95 evidence; scale-to-zero, placement and contention may affect the first request. | Current minimum spend, included usage and database charges could not be retrieved. Calculate both idle and expected-traffic totals from the live pricing page. |
| **Cloudflare Workers plus PostgreSQL provider** | Next.js through the OpenNext Cloudflare adapter; PostgreSQL is a separate service connected through Hyperdrive or its provider's supported driver. This is a split deployment, not one app platform. | Workers Cron Triggers can run a scheduled handler without exposing a public cron URL. Confirm that the chosen adapter supports the scheduled entry point and that the tick's authorization boundary matches the Backend design. If the handler calls a protected HTTP route, send and validate a secret. | Potentially useful for edge redirects, but the database round trip remains. No compatible end-to-end `/try` measurement is available. The extra adapter and database boundary add operational work. | Worker and Hyperdrive prices plus PostgreSQL provider charges could not be retrieved. A free Worker tier does not make the complete app and database free. |
| **Vercel Hobby** | Native Next.js, but the plan is for personal, non-commercial use. | Daily Cron Jobs only; it does not meet the five-minute requirement. | Not considered for production. | Free price does not cure the commercial-use and schedule restrictions. Rejected. |

Render and Railway are the simpler low-cost candidates to price first. Cloudflare is a free-tier candidate for a prototype or a separately measured redirect path, not a proven full-app answer. No candidate is approved by this document.

## Pricing source check

On 5 December 2026, I attempted to retrieve each vendor's primary pricing pages from this environment. The outbound proxy returned HTTP 403 for all six checks, so the live price tables and plan terms were not readable. I have therefore left current dollar figures as **unverified** instead of repeating stale numbers. Re-open the listed pages from a network that can reach them before comparing a monthly budget or making a purchase.

The decision comparison should record, for each quote: free-tier commercial eligibility; minimum always-on web compute; database floor and storage; cron job/runtime cost; outbound transfer; included usage; and overage behavior. Include an idle month and the expected first-month traffic. No monthly total is verified in this document.

## Verification plan before selection

1. Deploy the same Next.js build and schema to each serious candidate. Run migrations with the owner connection, then run application traffic only through `bp_app`.
2. Place app and PostgreSQL in the same region. Keep logging enabled and use the real `/try/{code}` route with its production query and click write behavior.
3. Run k6 or equivalent from at least one US and one EU location. Measure warm and cold requests, including the first request after an idle period. Report 302 time-to-first-byte p50, p95 and p99, error rate, and database wake-up time.
4. Verify the cron schedule over at least 24 hours: invocation timestamps, no overlap, authenticated request rejection without the secret, and success with the secret. A vendor schedule display alone is not proof of delivery cadence.
5. Price the measured resource configuration using the current official pages. Include app, database, cron, bandwidth and storage. The candidate fails the release gate until p95 is measured below 150 ms and the monthly bill is known.

No candidate has passed these checks. Current `/try` latency, exact regional placement options on current plans, cold-start behavior, cron delivery guarantees, and monthly totals could not be verified.

## Sources

Vendor pages to re-check; URLs accessed/attempted on **5 December 2026**. Pricing content was blocked by the outbound proxy (HTTP 403), so the links are citations for follow-up, not verified quotes.

- Render: [pricing](https://render.com/pricing), [Next.js deployment](https://render.com/docs/deploy-nextjs-app), [Cron Jobs](https://render.com/docs/cronjobs), [PostgreSQL](https://render.com/docs/databases).
- Railway: [pricing](https://railway.com/pricing), [Next.js guide](https://docs.railway.com/guides/nextjs), [cron jobs](https://docs.railway.com/guides/cron-jobs), [PostgreSQL](https://docs.railway.com/guides/postgresql).
- Cloudflare: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [OpenNext for Cloudflare](https://opennext.js.org/cloudflare), [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/).
- Database/compute price references checked for possible combinations: [Neon pricing](https://neon.com/pricing), [Fly.io pricing](https://fly.io/docs/about/pricing/). Neither was scored as a complete candidate in this shortlist.
- Vercel: [Hobby terms](https://vercel.com/docs/limits/fair-use-guidelines), [Cron usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Hobby plan](https://vercel.com/docs/plans/hobby), [pricing](https://vercel.com/pricing).
