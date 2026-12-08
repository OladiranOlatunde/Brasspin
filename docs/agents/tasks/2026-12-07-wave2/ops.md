# Ops

Read the README here first. Founder-only steps are marked; do everything else.

1. **Founder:** create the Render account; create Polar sandbox products (Campaign Pass $49, Founding Annual Pass $199) and give the product ids and webhook secret to Ops through the environment's secrets, never in chat or the repository.
2. Stand up staging from `docs/ops/render.example.yaml` and `docs/ops/staging-runbook.md`: web service plus Render Postgres, the app on the `pg` driver (needs the new #139 PR merged). Confirm PITR on the chosen plan and record the plan name and price you read.
3. Memory test, region (OQ-64), the 5-minute tick call with a real log line from the host (`ops/cron/tick-call.sh`), the weekly backup to R2 and one restore drill into a scratch database (RPO 24 h, RTO 8 h): report measured times.
4. k6 on a machine with the binary, against staging: `/try/[code]` p95 ≤ 150 ms (H-02) and QA's invite and statement scenario at p95 ≤ 300 ms.
5. Lighthouse on staging for `/`, `/pricing`, an offer page and the invite page, against the budgets in the PRD.
6. Polar sandbox end to end: checkout, webhook signature, duplicate webhook, refund.
7. Support mailbox: hello@Brasspin.co receives mail and is monitored; set up the sender domain for outgoing email (SPF, DKIM) and report the checks.
8. Update `docs/ops/launch-day-runbook.md` with the dispute-by-email procedure.
Report measured values only; anything not run is NOT RUN with the reason.
