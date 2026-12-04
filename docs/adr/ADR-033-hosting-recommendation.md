# ADR-033: Hosting recommendation (O-19)

| | |
|---|---|
| **Status** | **Proposed.** The founder has not decided. Nothing here is a ruling. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect |
| **Resolves** | O-19 (hosting plan that permits commercial use and runs the 5-minute tick), once approved |
| **Changes PRD text?** | No. It would confirm the PRD §10.2 default. |

Claim tags follow `AGENTS.md` §2. Prices below were read from search summaries of the vendors' own pages on 4 December 2026. I did not open the live pages, and some pages in the results disagreed with each other. Every figure is therefore an *unverified assumption* until someone confirms it on the live pricing page before the founder approves.

## 1. Context

*Requirement.* PRD §10.2 lists Vercel (Pro plan if needed for the 5-minute cron), Neon or equivalent managed Postgres, Cloudflare R2 for evidence, and Resend. The §10.2.1 hosting rule forbids a commercial product on a hobby tier whose terms bar commercial use, and requires a plan that supports the 5-minute tick. O-19 asks the founder to confirm the plan before D1.

*Requirement.* PRD §11.1: `/try/{code}` redirect p95 ≤ 150 ms and never blocked by click logging. The Gherkin in US-07 says "redirected (302) in under 150 ms p95". `POST /api/track/event` p95 ≤ 200 ms. API p95 ≤ 300 ms excluding third-party calls.

*Requirement.* PRD §3.8: the model needs roughly 28 to 84 paid listings a month for $1,000 to $3,000 net, at about $35.97 net per listing in the conservative case. Hosting is the largest fixed cost in the first months.

*Existing implementation (verified from the repo).* One Next.js app, Postgres through Drizzle, a single scheduled tick endpoint, `/try/[code]` as a route handler under `src/app/try/[code]/`. Backend's `/try` reads one indexed row and writes the click after the response. Its p95 has **not** been measured (Backend report, PR #44).

*Unknown.* Which region the users are in. The audience is the US and EU (founder brief), and a single region cannot be close to both.

## 2. Criteria

| # | Criterion | Why |
|---|---|---|
| C1 | Terms permit a commercial product | PRD hosting rule |
| C2 | Runs the tick at least every 5 minutes | PRD §10.2 |
| C3 | `/try` p95 ≤ 150 ms, including database wake-up and cold starts | PRD §11.1 |
| C4 | Monthly fixed cost at zero traffic, and cost as traffic grows | PRD §3.8 unit economics |
| C5 | Operational load for one person | PRD locked decision 4 (self-service by design; one person plus AI coding agents) |
| C6 | One deployable unit, one set of secrets | ADR-001 modular monolith |

## 3. What decides the 150 ms target

*Proposal (Architect analysis, not measured).* For a redirect that does one database read, the time is the sum of:

1. a cold start of the function, if the platform scales to zero;
2. waking the database compute, if the database scales to zero (Neon's own material describes this as a delay of a few hundred milliseconds and advises switching scale-to-zero off for latency-sensitive services);
3. the network round trip between function and database, which is small only when they are in the same region;
4. the network round trip between the visitor and the function, which a single region cannot make small for both continents.

Items 1 and 2 can each exceed the whole 150 ms budget on their own. Item 4 means the target must be defined: **PRD §11.1 does not say whether the 150 ms is server time or measured from the visitor.** That is a question for the founder (OQ-64 below).

## 4. Options

| Option | Description | C1 | C2 | C3 | C4 | C5 | C6 |
|---|---|---|---|---|---|---|---|
| **A. Vercel Pro + Neon, same region** (PRD default) | One app on Vercel Pro, Neon Launch, compute and function colocated, scale-to-zero **off** on the production compute | Yes | Yes (Pro cron to once a minute) | Plausible; needs the k6 gate | Floor about $40 to $45 a month | Lowest | Yes |
| **B. A, with scale-to-zero on** | Same, database allowed to suspend | Yes | Yes | **At risk**: first redirect after 5 idle minutes pays the wake-up | About $20 plus small usage | Lowest | Yes |
| **C. A, with `/try` on Cloudflare Workers via Hyperdrive** | Redirect only runs on Workers; rest stays on Vercel | Yes | Yes | Better cold start; the database read still crosses to Neon's region | A's cost plus at least $5 for the Workers Paid plan | Higher: two platforms | **No** (second deploy and second secrets) |
| **D. One always-on container host** | App and tick on a small always-on host (not priced here) | Check terms | Yes | No cold start; single region | Not researched | Higher: you run it | Yes |
| **E. Vercel Hobby** | | **No** | Daily cron only | n/a | n/a | n/a | n/a |

### 4.1 Cost model (assumption)

Figures from the vendors' pages as summarised on 4 December 2026 (*unverified assumption*):

| Item | Figure |
|---|---|
| Vercel Pro | $20 a month platform fee, includes one deploying seat and $20 of usage credit; extra seats $20 a month each |
| Vercel Hobby | Personal, non-commercial use; cron at most once a day |
| Vercel Pro cron | Up to once a minute |
| Neon Launch | $0.106 per compute-unit-hour; storage $0.35 per GB-month; scale-to-zero after 5 minutes idle, can be turned off on Launch; no monthly minimum |
| Cloudflare Workers Paid | $5 a month minimum; 10 million requests a month included, then $0.30 per million; Hyperdrive included |

Arithmetic (mine): an always-on 0.25 compute-unit database is 0.25 × 730 hours × $0.106 ≈ **$19.35 a month** for compute, plus storage. With the $20 Vercel fee the floor is about **$40 a month** before function usage beyond the included credit and before Resend, R2 and Sentry. One paid listing nets $35.97 to $36.55 (PRD §3.8), so the always-on database and the Vercel fee together are covered by **two paid listings a month**.

## 5. Decision (recommendation)

*Proposal.* Choose **Option A**.

1. Vercel **Pro**, in one region, with the Neon database in the **same region**. Vercel Hobby is rejected (C1).
2. Neon **Launch** with scale-to-zero **off** on the production compute, at the smallest size that passes the load test. Keep scale-to-zero on for preview and development branches.
3. The tick is a Vercel Cron job every 5 minutes (Pro allows more often). The PRD's fallback, a GitHub Actions scheduled workflow, is not needed.
4. Do not split `/try` onto Workers unless the load test fails with A configured as above. If it fails, Option C is the next step, and it needs a new ADR because it breaks C6.
5. **Gate before launch:** a k6 run against the deployed app, from a US and an EU location, with a hot and a cold start and an idle database, reporting p95 for `/try/[code]`. The result decides whether A passes. Without it, C3 is unproven.

## 6. Alternatives not chosen

| Option | Why not |
|---|---|
| B (scale-to-zero on) | Saves about $19 a month but puts the database wake-up on the first redirect after any idle gap, which is exactly the visitor the target protects |
| C (Workers for `/try`) | Adds a platform and a second copy of redirect logic and secrets for a benefit that is not yet shown to be needed |
| D (always-on host) | Not researched; no evidence it beats A for a solo builder, and it moves operations onto the founder |
| E (Hobby) | Terms forbid commercial use; daily cron only |

## 7. Consequences

- The fixed cost is about $40 a month from the first day, not $20.
- The p95 target depends on region choice. One region serves one continent well. The PRD does not say which; the founder must.
- If EU visitors matter for the redirect, a US-only region may fail the target for them even when the server is fast (OQ-64).
- Seats cost $20 a month each on Vercel Pro. Adding a collaborator adds cost.
- Preview databases on scale-to-zero will be slow on first use. That is acceptable for previews.

## 8. Risks

| Risk | Note |
|---|---|
| Figures are stale or wrong | Searched summaries, not live pages; some conflicts between pages. Confirm before approval |
| Always-on compute is more than 0.25 units | Cost rises linearly; recheck after the load test |
| The 150 ms is end-to-end from the visitor | Option A may not meet it for the far continent; Option C would not fix the database round trip either |
| Vercel changes plan terms | PRD already says confirm current terms |
| Cron count or frequency limits differ from the summary | Pages disagreed on counts; confirm the project's one-job need |

## 9. Open question raised

**OQ-64. Meaning and region of the `/try` 150 ms target.** PRD §11.1 and US-07 say p95 ≤ 150 ms but not whether this is server time or from the visitor, nor which region serves it. *Recommendation:* define it as time to first byte of the 302 at the edge of the chosen region, measured from a US and an EU location, and choose the region where most visitors are expected. *Decision owner:* Founder. *Blocks:* the k6 gate in section 5. (Not yet in `open-questions.md`: PR 52 appends OQ-59 to OQ-63 at the same place, so this entry and the ADR index row are added after that PR merges, to avoid a merge conflict.)

## 10. Sources

Search summaries on 4 December 2026, to be confirmed on the live pages:

- Vercel: [cron usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Hobby plan](https://vercel.com/docs/plans/hobby), [Pro plan](https://vercel.com/docs/plans/pro-plan), [pricing](https://vercel.com/pricing).
- Neon: [pricing](https://neon.com/pricing), [plan limits](https://neon.com/docs/introduction/limits).
- Cloudflare: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/index.md).

## 11. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Pending | |
| Principal Software Architect | Proposed | 4 Dec 2026 |
| QA / Security | Pending review | |
