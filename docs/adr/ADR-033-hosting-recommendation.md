# ADR-033: Hosting recommendation for a no-cost or low-cost plan (O-19)

| | |
|---|---|
| **Status** | **Accepted: Option A** by the founder on 7 December 2026 (OQ-78), subject to the gates below. Prices were read on 5 December and are not confirmed at checkout; confirm them when buying. |
| **Date** | 5 December 2026. Rewrites the 4 December version (which recommended Vercel Pro and used search summaries only). |
| **Author** | Principal Software Architect |
| **Founder constraint (5 December 2026)** | A no-cost or low-cost hosting plan. **Vercel Pro is rejected.** |
| **Resolves** | O-19 (a hosting plan that permits commercial use and runs the 5-minute tick), once approved |
| **Changes PRD text?** | **Yes, if approved.** PRD line 2154 (hosting row: "Vercel (Pro plan if needed for 5-minute cron)"), line 2121 (scheduler: "Vercel Cron"), and the `ADR-001` hosting row. PRD line 2154 already names a GitHub Actions scheduled workflow as the fallback, and ADR-001 names "a small always-on worker". |

Claim tags follow `AGENTS.md` §2. **Every price, limit and term below was read from the vendor's own page on 5 December 2026** (section 3, with links). It is an *unverified assumption* until someone confirms it at checkout, because pages change and I did not sign up for any plan. Where a page was not read, the text says so.

## 1. Context

*Requirement.* PRD §10.2 lists Vercel, a managed Postgres (Neon or equivalent), Cloudflare R2 and Resend. PRD §10.2.1 forbids a commercial product on a tier whose terms bar commercial use, and the tick (`POST /api/cron/tick`) must run every 5 minutes (§10.1, §10.11). PRD §11.1: `/try/{code}` redirect p95 ≤ 150 ms, never blocked by click logging.

*Founder decisions.* ADR-036 and ADR-038 make the first launch invite-only; ADR-035 sets the revenue per founder. A Campaign Pass nets about $45.31 on a non-US card (ADR-035, unverified). One Campaign Pass a month covers a $13 plan with room to spare; it would barely cover a $40 plan.

*Existing implementation (verified on main).* One Next.js app, Postgres through Drizzle, one tick endpoint, `/try/[code]` as a route handler. `after()` is used for click logging. No deployment exists and no p95 has been measured.

*Unknown.* The visitor region (US and EU per the founder brief; a single region cannot be near both), and the monthly traffic.

## 2. Criteria

| # | Criterion | Source |
|---|---|---|
| C1 | The terms permit a commercial product | PRD §10.2.1 |
| C2 | Runs the tick at least every 5 minutes | PRD §10.2 |
| C3 | `/try` p95 ≤ 150 ms, including cold starts and database wake-up | PRD §11.1 |
| C4 | Fixed monthly cost at zero traffic, and how it grows | Founder constraint |
| C5 | Operating load for one person plus coding agents | PRD §1.1 |
| C6 | One deployable unit, one set of secrets | ADR-001 |
| C7 | Production data survives: backups with RPO 24 h and RTO 8 h | Release gate S-13 |

## 3. What the vendors' pages say (read 5 December 2026)

| Vendor and item | Fact | Page and date shown |
|---|---|---|
| **Vercel Hobby, terms** | "You shall only use the Services under a Hobby plan for your personal or non-commercial use." | [Terms of Service §4](https://vercel.com/legal/terms), last updated 2026-10-19 |
| Vercel Hobby, cron | Once per day only; timing precision ±59 minutes; an expression that runs more often fails the deploy | [Cron usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing), updated 2026-07-15 |
| Vercel Pro, seats | Developer seats $20 per user per month | [Hobby plan page](https://vercel.com/docs/plans/hobby), updated 2026-11-12 |
| **Cloudflare Workers Free** | 100,000 requests a day; 10 ms of CPU per invocation | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), modified 2026-12-03 |
| Cloudflare Workers Paid | $5 a month minimum; 10 million requests and 30 million CPU-milliseconds included | same |
| Cloudflare Cron Triggers | Supported on Workers; the per-account count limit is on a different page that I did not read | [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), modified 2026-11-18 |
| Cloudflare Hyperdrive, Free | 100,000 database queries a day | Workers pricing page, same date |
| Next.js on Cloudflare | `@opennextjs/cloudflare` supports the Node runtime, all minors of Next.js 16 and the latest minor of 15, and `after`. Worker size limit 3 MiB (Free) or 10 MiB (Paid), compressed | [OpenNext Cloudflare](https://opennext.js.org/cloudflare), undated |
| Cloudflare R2 | Free: 10 GB-month stored, 1 million Class A and 10 million Class B operations a month; egress free | Workers pricing page (R2 section), 2026-12-03 |
| **Neon Free** | Permanent, no card. 100 CU-hours per project per month; 1 GB storage per project; scale-to-zero after 5 minutes and **cannot be turned off**; running out of CU-hours suspends compute until the next period; a suspended database restarts "typically within a few hundred milliseconds" | [Neon pricing](https://neon.com/pricing), last updated 2026-12-01 |
| Neon Launch | $0.106 per CU-hour; storage $0.35 per GB-month; scale-to-zero can be disabled; the page's own always-on "low load" example (190 CU-hours, 5 GB) is $22 a month | same |
| **Render Free** | A Free web service spins down after 15 minutes without traffic and takes about a minute to start; "Do not use them for production applications"; a Free Postgres **expires 30 days after creation** (14 days' grace, then deleted) and has no backups | [Render: Deploy for free](https://render.com/docs/free), undated |
| Render paid | Web service "less than 1 CPU, 512 MB RAM" $7 a month; Postgres 256 MB $6 a month, 1 GB $19; Hobby workspace $0 with 5 GB bandwidth included, then $0.15 per GB; Postgres point-in-time recovery 3 days on the Hobby workspace; cron job compute $0.00016 a minute, "prorated by the second" | [Render pricing](https://render.com/pricing), undated |
| **Netlify Free** | "300 credit limit"; a production deploy costs 15 credits, compute 10 credits per GB-hour, bandwidth 20 credits per GB | [Netlify pricing](https://www.netlify.com/pricing/), undated. Whether the Free plan allows commercial use was not read |
| **Hetzner Cloud** | Regular Performance from €5.49 a month; Cost-Optimized from €5.99 (shown "Currently not available" when read); prices exclude VAT | [Hetzner Cloud](https://www.hetzner.com/cloud), undated |
| **GitHub Actions schedule** | Shortest interval 5 minutes; the event "can be delayed during periods of high loads" and "some queued jobs may be dropped"; in a **public** repository scheduled workflows are disabled after 60 days without repository activity | [Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), undated. The free-minutes allowance for a private repository was not read |
| **Resend** | Free: 3,000 emails a month and 100 a day; Pro $20 a month for 50,000 | [Resend pricing](https://resend.com/pricing), undated |
| **Polar** | Starter 5% + 50¢; +1.5% for cards issued outside the US; fee is on the total the customer pays, tax included | [Polar fees](https://polar.sh/docs/merchant-of-record/fees), undated |

Not researched: Sentry, PostHog, UptimeRobot, Fly.io, Railway, Koyeb, Supabase, any provider's terms of service other than Vercel's.

## 4. Findings

### 4.1 No free tier meets the requirements for production

| Free tier | Why not |
|---|---|
| Vercel Hobby | Terms bar commercial use (C1). Cron once a day (C2) |
| Render Free web service | Spins down after 15 minutes and takes about a minute to start (C3). Not for production, by Render's own page |
| Render Free Postgres | Expires in 30 days, no backups (C7) |
| Cloudflare Workers Free | 10 ms CPU per invocation is unlikely to fit a Next.js server render; the 3 MiB Worker limit is tight (both *unverified* for this app) |
| Neon Free | See 4.2 |
| Netlify Free | A 300-credit cap makes a production month unpredictable; commercial terms not read |

Free tiers are right for **preview and development**: Neon Free with scale-to-zero for preview branches, Render Free for throwaway previews.

### 4.2 Neon Free and a 5-minute tick do not fit (my arithmetic, not measured)

Neon suspends compute after 5 minutes without activity. A tick every 5 minutes means a query arrives at least every 5 minutes, so the compute is awake nearly all the time. At the smallest size the page's own examples use (0.25 CU; the Free minimum was not read) that is about 0.25 × 730 hours ≈ **182 CU-hours a month against 100 included**. Compute would be suspended for the rest of the month after about 400 hours (about 17 days). Changing the tick to a slower rhythm is a PRD change and is not proposed.

On Launch the same always-on database costs about 0.25 × 730 × $0.106 ≈ **$19.35** plus storage ($0.35 per GB), in line with Neon's own $22 example.

### 4.3 What decides the 150 ms target

The redirect does one indexed read. Its time is a possible cold start of the web process, a possible wake-up of the database, the round trip from the web process to the database, and the round trip from the visitor to the web process. An always-on web service and an always-on database in the same region remove the first two. A single region cannot make the fourth small for both continents. **PRD §11.1 and US-07 do not say whether 150 ms is server time or measured from the visitor** (OQ-64, below).

## 5. Options

Monthly fixed cost at zero traffic, from the pages in section 3. Excludes tax, bandwidth beyond the included amount, and Resend, Sentry and PostHog.

| Option | What it is | Fixed cost | C1 | C2 | C3 | C5 | C7 |
|---|---|---|---|---|---|---|---|
| **A. Render paid web service and Render Postgres** | `next start` on a $7 service and a $6 Postgres in one region; the tick as a Render cron job | **$13** plus about $0.12 for the cron (my arithmetic: 8,640 runs a month at 5 seconds each is 720 minutes at $0.00016) | Paid service; Render's terms not read | Yes (cron expressions are supported; minimum interval not read) | No cold start by design for paid services (not stated on the page; unverified). Needs the k6 gate | Low | PITR 3 days on the Hobby workspace; RPO and RTO need a restore drill |
| B. Hetzner VPS running Node and Postgres | One small server; Caddy for TLS; a systemd timer for the tick; backups to object storage | About **€5.49** plus VAT | Check terms | Yes | No cold start | **High**: patching, TLS, backups, restores, deploys are all ours. ADR-001 rules out Docker without an ADR; plain Node is fine | Self-run; needs a drill |
| C. Cloudflare Workers Paid with Neon Launch | Worker through OpenNext, Cron Triggers, Neon always-on | **$5 + about $19.35 to $22** (about $24 to $27) | Terms not read | Yes | Good edge response; the database round trip remains; adapter risk for `after` and caching | Medium: two vendors, an adapter, a 10 MiB size limit | Neon history window: up to 7 days on Launch |
| D. Vercel Pro with Neon Launch | The 4 December recommendation | $20 per seat + about $19.35 (about $40) | Yes | Yes | Plausible | Low | Neon |
| E. Vercel Hobby | | $0 | **No** | **No** | n/a | n/a | n/a |
| F. All free tiers | Neon Free, Render Free, Workers Free | $0 | Unclear | Fails (4.2) | Fails (spin-down) | n/a | Fails (30-day database) |

**Rejected by the founder:** D. **Rejected by the pages:** E and F for production.

## 6. Recommendation (proposal)

*Proposal.* Choose **Option A: Render paid web service plus Render Postgres, one region, about $13 a month.**

1. Web service on the $7 "less than 1 CPU, 512 MB" plan to start; Render Postgres on the $6 plan. If the load test or the memory test fails, move the web service to the next plan up (1 CPU, 2 GB, $25 a month) and the database to the 1 GB plan ($19 a month). That is $44, still no more than Option D.
2. The tick runs as a Render cron job calling `POST /api/cron/tick` with the bearer secret. **GitHub Actions is the backup, not the primary:** its schedule can be delayed or dropped, and in a public repository it stops after 60 days of no activity. It could not be the only trigger for a job that INV-05 expects within an hour.
3. Neon Free with scale-to-zero stays for preview databases and local development, as the 4 December ADR said.
4. R2 and Resend stay on their free tiers at soft-launch volume. Resend Free's 100 emails a day is the first limit likely to bite (invites, reminders, statements); Pro is $20 a month.
5. Cloudflare Workers via OpenNext (Option C) is the named upgrade path if the k6 run shows the far continent misses 150 ms. It needs a new ADR because it breaks C6.
6. Hetzner (Option B) is the cheaper fallback if the founder will take on the operations. It is not recommended for a solo build.

**Gates before launch (all must pass):**

| Gate | Evidence needed |
|---|---|
| k6 against the deployed app from a US and an EU location, hot and after idle | p95 for `/try/[code]` (script exists on PR #66) |
| Memory test of the Next.js server on 512 MB under the k6 load | No restarts, no out-of-memory exit |
| Restore drill | A restore from point-in-time recovery inside RTO 8 h; RPO within 24 h |
| Cron test | The tick runs every 5 minutes for 24 hours; INV-05 clean |
| Environment change test | A flag change (ADR-036) takes effect after the host's normal restart; record how long |
| Terms check | Render's and Neon's terms for commercial use read by the founder or counsel |

## 7. Consequences

- Fixed cost is about $13 a month, not $40. One Campaign Pass a month covers it.
- PRD lines 2121, 2154 and the ADR-001 hosting row need the founder's amendment (PRD §1.5).
- Deploys, the cron job and secrets move from Vercel's dashboard to Render's. The deploy guide (PR #65) is written for the host named in it and needs a check against this choice.
- The `next.config.ts` and any Vercel-specific setting need a review for a Node server (not done here).
- A single instance means no horizontal scaling and a short outage on each deploy unless Render's zero-downtime deploys apply (listed on its pricing page for all plans).

## 8. Risks

| Risk | Note |
|---|---|
| Prices or terms changed since 5 December | Everything is dated and unverified; confirm at checkout |
| 512 MB is too little for Next.js 15 | Memory gate; upgrade path priced above |
| 0.1 CPU and 256 MB Postgres is thin | Upgrade to the 1 GB plan; the redirect is one indexed read but this is unproven |
| The 150 ms means "from the visitor" | A single region may miss it for the far continent. Option C does not remove the database round trip either |
| Render cron minimum interval is not 5 minutes | The page says "full support for cron expressions"; the minimum interval was not read. The 24-hour cron test decides |
| Vendor lock-in is small | A Node server, Postgres and a cron call move to Hetzner or elsewhere with a dump and a restore |

## 9. Open question raised

**OQ-64. Meaning and region of the `/try` 150 ms target.** PRD §11.1 and US-07 say p95 ≤ 150 ms but not whether this is server time or measured from the visitor, nor which region serves it. *Recommendation:* define it as time to first byte of the 302 at the chosen region, measured from a US and an EU location, and choose the region where most visitors are expected. *Decision owner:* Founder. *Blocks:* the k6 gate in section 6. (The entry and the ADR index row are added in a follow-up PR with the other open questions from 5 December, to avoid conflicting edits.)

**OQ-78. Hosting choice.** *Ruled 7 December 2026:* Option A (Render paid web service plus Render Postgres, Vercel Pro rejected). Gates before relying on it: (1) test the web service memory under load, budget about $25 a month for more than 512 MB; (2) confirm point-in-time recovery on the database plan bought, start on the 1 GB tier, and add a weekly logical backup to R2; (3) run k6 against staging (H-02); (4) choose the region near most visitors (OQ-64 default). Neon Free is for preview branches only.

## 10. What is unverified

- Every price and limit in section 3 (read on 5 December 2026, not confirmed at checkout).
- Render's, Neon's and Cloudflare's commercial-use terms (not read).
- Render's available regions and whether a paid service ever idles to zero (not read).
- The Render cron job's minimum interval.
- Neon Free's minimum compute size (used 0.25 CU from the page's examples).
- GitHub Actions' free-minute allowance and whether this repository is public.
- That the app runs in 512 MB, and that Next.js self-hosting needs no change to `next.config.ts` (Next.js docs not read).
- Everything about p95 latency: nothing has been measured.

## 11. Sources

Pages read on 5 December 2026: [Vercel Terms of Service](https://vercel.com/legal/terms), [Vercel Hobby plan](https://vercel.com/docs/plans/hobby), [Vercel cron usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [OpenNext for Cloudflare](https://opennext.js.org/cloudflare), [Neon pricing](https://neon.com/pricing), [Render pricing](https://render.com/pricing), [Render free tier](https://render.com/docs/free), [Netlify pricing](https://www.netlify.com/pricing/), [Hetzner Cloud](https://www.hetzner.com/cloud), [GitHub Actions events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), [Resend pricing](https://resend.com/pricing), [Polar fees](https://polar.sh/docs/merchant-of-record/fees).

## 12. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Pending | |
| Principal Software Architect | Proposed (rewrite) | 5 Dec 2026 |
| QA / Security | Pending review | |
