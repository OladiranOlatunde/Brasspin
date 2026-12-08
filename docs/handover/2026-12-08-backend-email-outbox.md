# Email outbox sender (PR to be filled in)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/email-outbox-sender · **Base:** main (carries migration 0012 `outbox_failure_class`, identical to PR #170, until #170 merges)

## What changed and why
Wave 2 task 5 (F-21, PRD T15). `runOutboxSender` sends due rows of `notifications_outbox` through an injected `EmailTransport` (real Resend adapter, fake in tests). Safe to call from the tick and to run twice at once.

- One transaction per row: `pg_try_advisory_xact_lock` (one sender at a time; a run that cannot get it stops), count today's sends from the table (daily cap), then `select ... for update skip locked`. Marked sent only after the transport accepted; `provider_message_id` stored; the row's `idempotency_key` is sent to Resend as its idempotency key.
- Delivery is at least once: a crash after Resend accepted and before the commit leaves the row queued, so it is sent again. The same Resend idempotency key (valid 24 hours) makes Resend return the first result instead of delivering twice. After 24 hours a duplicate is possible. The cap count can then be one short. Test: "crash between the transport and the database mark".
- A sealed invite token: the whole payload becomes `{}` after a successful send and when a row is closed for good (failed or suppressed). A retryable failure keeps it so the retry can send. Logs hold event, row id, status, duration, failure class only.
- Retries: 3 attempts (PRD T15), delay 30 min then 60 min, cap 6 h, plus or minus 20 percent jitter (all constants, a default I chose: the PRD gives none). Then `failed` with a `failure_class`.
- Daily cap: `EMAIL_DAILY_CAP`, default 100 (Resend free plan). At the cap, due rows get `send_after` = 00:00 UTC next day plus 1 ms per row in priority order; they stay `queued`. Provider quota errors do the same without counting an attempt.
- Priority: `invite.send` and `E-01` first, `E-22` and `E-25` last, rest between; oldest first inside a class.
- Unknown kind: `failed`, class `unknown_kind`, the batch continues. A payload the template cannot render: `render_failed`. A blanked invite (expired or revoked): `suppressed`, class `payload_blanked`, nothing sent. Address on `invite_suppressions`: `suppressed`, `address_suppressed`.
- `getOutboxCounts` gives the founder or operator view: due, deferred, sent today, cap, remaining, failed, suppressed, rows by failure class, oldest due.

## Files
`src/server/outbox/{sender,transport,render,backoff,counts,runtime}.ts`, tests `src/server/outbox/outbox.unit.test.ts` and `sender.db.test.ts`; `src/config/constants.ts` (OUTBOX_*), `src/config/env.ts` (`readOutboxEnv`), `.env.example` (`EMAIL_DAILY_CAP`), `src/server/emails/templates.ts` (exported `escapeHtml` and `safeUrl`, nothing else); migration 0012 `outbox_failure_class` (SQL, snapshot, journal) and `docs/architecture/review-migration-0012-outbox-failure-class.md` (identical to PR #170; once #170 merges, merge main here and these drop out of the diff).

## What I ran and saw
See the PR body for counts. Database tests ran against local Postgres 16 as the `bp_app` role. Nothing touched the network.

## Open issues and risks
- Not registered in the tick: `src/server/tick/service.ts` is shared with Backend 1's steps. Registration: add `"email_outbox"` to `StepName`, one plan entry `{ step: "email_outbox", run: async () => (await sendDueEmails(db, { shouldStop })).sent }` (from `src/server/outbox/runtime.ts`), and pass `db` into the tick deps. Until then nothing sends.
- Deferred rows have `send_after` in the future, so INV-08 (queued older than 1 hour) is not triggered by a cap deferral, and not by a retry either. An operator needs `queued_later` from the counts to see them.
- The advisory lock makes sending one-at-a-time across the whole database. At 100 mails a day this costs nothing; revisit before raising the cap by orders of magnitude.
- A bad Resend key (`provider_auth`) is retried and counts attempts, so after 3 ticks those rows become `failed`. There is no requeue tool yet.
- Notification preferences: the schema has none (`alert_subscriptions` is not a per-user email preference store used by any writer). Only `invite_suppressions` is honoured. E-25 opt-outs (`claim_tokens.suppressed`, keyed by a different hash) are not checked here.
- Bounce and complaint handling is out of scope.
- A row left `queued` forever by a template nobody writes yet is not possible: unknown kinds fail.

## Decisions needed
Founder call (logged here, not yet in open-questions): the outbox follows T15, 3 attempts. The PRD scenario near line 1373 (retries for 24 hours) conflicts with T15; logged as a documented conflict, defaults kept (3 attempts, 30 min then 60 min).

Backoff values and the priority classes are my defaults. Confirm or change them in `src/config/constants.ts`.

## Next steps
Register the step in the tick once Backend 1's tick changes merge. Add an operator view over `getOutboxCounts`. After Resend domain setup, send one real email on staging (NOT VERIFIED: no real Resend call was made).
