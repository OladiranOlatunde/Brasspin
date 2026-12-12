# 7 December 2026: Ops: dispute-by-email procedure; what I could not do

**Changed:** `docs/runbooks/launch-day-checklist.md`: new section "Disputes handled by email" (mail test, SPF/DKIM check, six-step support procedure). There is no `launch-day-runbook.md` in the repository; this checklist is the launch-day document.
**Not done, with the reason (all NOT RUN):**
- **Staging on Render:** #139 (the `pg` driver) is open, not merged, so the app cannot run on Render Postgres yet; also no Render account (founder step).
- **Render plan and PITR:** not read; no account.
- **Memory test, region check, tick log line, backup to R2, restore drill:** need a running staging service and R2 credentials; none exist in this environment.
- **k6, Lighthouse:** no k6 binary and no Lighthouse CLI here (`which k6 lighthouse` returned nothing).
- **Polar sandbox end to end:** the sandbox products do not exist (founder step).
- **hello@Brasspin.co receipt, SPF, DKIM:** no mail access; a DNS lookup from this environment returned no answer (no `dig`; the DNS-over-HTTPS request got no reply and `getent hosts brasspin.co` found nothing), so I do not know whether the domain resolves.
**What would unblock:** merge #139 and #137; founder creates the Render account, R2 credentials and Polar sandbox products and supplies them through environment secrets; a machine with k6.
**Ran:** `pnpm lint`, `pnpm typecheck` (docs only).
