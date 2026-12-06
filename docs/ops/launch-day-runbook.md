# Launch-day runbook: flags, rollback, first hour

**Status:** draft. Nothing here has been run: there is no deployed environment yet (`docs/STATUS.md`). Companion to `docs/runbooks/launch-day-checklist.md` (the gate list). This page is the operating procedure on the day. Soft launch is planned for 15 December 2026 (PRD §15.1); that is a plan date.
**Hosting:** ADR-033 (Render, pending the founder's choice, OQ-78). Commands below say "host dashboard" instead of naming a vendor feature I have not verified.

## 1. Launch state (set before inviting anyone)

| Setting | Launch value | Why |
|---|---|---|
| `BOARD_ENABLED` | unset or `false` | Public board is hidden at launch (founder decision 5 Dec, ADR-036). Only the exact text `true` turns it on. `1`, `TRUE` and `yes` do not |
| `APPLICATIONS_ENABLED` | unset or `false` | Application queue hidden. Invite-first is the front door |
| `AUTH_ENABLED` | `true` | Sign-in must work for founders and creators |
| Passes | Pricing page in the "not open yet" state until the sandbox test in `polar-setup.md` passes and the founder decides OQ-80, OQ-81 and the refund terms | Do not take payment before then |
| Tick (cron) | Running every 5 minutes with its secret | Expiry and auto-close depend on it. Check it before anything else (H-03) |

Flags are read at startup. After changing one, **redeploy or restart**, then check the result in step 2. A flag that is off must give a 404 on `/offers` and `/offers/{slug}`, and the apply routes (ADR-036).

## 2. Before the first invite (30 minutes, in order)

1. The latest `main` commit has green `checks`, `db` and `secret-scan`.
2. Migrations ran on the production database: the host's deploy log shows every migration applied up to the number on `main`. (Today `main` stops at 0005; the stack adds 0006 onward.)
3. Open `/` and `/sign-in` in a private window on a phone and a laptop.
4. With the flags off, open `/offers`. Expect 404. Open `/try/<known code>` for a seeded test link. Expect a 302.
5. Sign in with a real email. Confirm the email arrives and the link works.
6. Create a test offer and a test invite, accept it in a second browser as a different email, walk to the confirmed deal. Delete nothing; mark it as test in the founder note.
7. Confirm one tick has run (host cron log shows a 200 from the tick route within the last 5 minutes).
8. Confirm the error and log destination is receiving events (send one test error).
9. Take a backup or confirm point-in-time recovery is on (host dashboard).

If any step fails, **do not invite anyone.** Fix it or roll back (section 4).

## 3. First hour after the first founder invite

Watch these. Write the time and the value in `docs/HANDOVER.md`.

| Minute | Check | Healthy | If not |
|---|---|---|---|
| 0 | Invite email delivered | Arrives in under 2 minutes; link opens the accept page | Check the email provider dashboard and suppression list; resend once |
| 5 | Error rate | No 5xx on `/api/v1`, `/try`, sign-in | Section 4 |
| 10 | Tick | Latest tick within 5 minutes, no error | Run the tick route manually with the secret; check the cron job |
| 15 | Accept works on a phone | Creator reaches "terms confirmed" in about 30 seconds (founder target, not yet measured) | Note the step where they stopped |
| 30 | Database | Connections and storage well under plan limits | Raise the plan, do not wait |
| 30 | Rate-limit hits | Few or none | A burst from one IP is normal for a founder sharing links; a flood is not |
| 60 | Money | No pass or payment exists unless the founder bought one on purpose. Every amount is an integer cent value shown in dollars | Stop and investigate before another invite |

Do not tune thresholds during the hour. Write down what you saw and decide afterwards.

## 4. Rollback

Think in three layers. Use the smallest one that fixes the problem.

1. **Switch off a feature (seconds to minutes).** Set the flag to `false` (or remove it) and restart. Hides the board or applications without a deploy. Nothing is deleted.
2. **Roll back the code (minutes).** Redeploy the previous good deploy from the host dashboard. This is safe only if the newer migrations are additive. Backend's migrations 0006 to 0010 are additive, but check the PR before relying on that. If a release contains a destructive migration, do not roll the code back past it without the migration's own rollback note.
3. **Restore the database (last resort, slow).** Point-in-time recovery to a time before the damage. Anything written after that time is lost. Never do this on your own: write down the target time first and have a second person read it.

Stop taking new invites while rolling back. Tell any founder who has an open invite; the invite stays valid until its 7 days run out.

## 5. Escalation and communication

- You decide. If a creator or founder reports a money problem, answer them the same day with what you know and what you do not. See `docs/runbooks/support.md` and `disputes.md`.
- Public wording: say what happened, who is affected, what you did, and when the next update is. Do not guess a cause.

## 6. After the first day

Record: how many invites were sent and accepted, time to accept, errors seen, anything surprising. Decide with data whether to open the board (`BOARD_ENABLED=true`) or the pass checkout. Neither opens by default.
