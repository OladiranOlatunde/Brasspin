# Backend 1: payment reminder and overdue (T10), 8 December 2026

Slice 9 of `docs/agents/tasks/2026-12-07-wave2/backend-1.md`. PRD §10.5.3, §10.7, tick T10, C-12, C-13. Defaults OQ-R1 to OQ-R5 in `docs/architecture/open-questions.md`.

## What changed

Two new tick steps, `payment_reminder` and `payment_overdue`, after the statement steps:

- 7 days after the latest statement's `issued_at`, a deal still `statement_issued` gets one E-17 notice (stage `reminder`) to the founder, plus an audit row `payment.reminder`.
- At 14 days: a `payment_overdue` reliability event (founder subject, `deal_id` set), an audit row `payment.overdue` and an E-17 notice (stage `overdue`).
- Each step is ONE SQL statement: due deals are locked `FOR UPDATE ... SKIP LOCKED`, the notice is inserted with its natural key `E-17:deal:<id>:v<version>:<stage>` (`on conflict do nothing`), and the event and audit row are inserted only from notice rows that were new. A repeat or an overlapping tick writes nothing. A deal no longer `statement_issued` is not selected. Deal status never changes. Payloads are ids only.

No migration: `reliability_events`, `notifications_outbox` and `audit_log` already fit.

## Files

`src/server/statements/payment-reminders.ts`, `payment-reminders.drizzle.ts`, `payment-reminders.test.ts`, `payment-reminders.db.test.ts`; `src/server/tick/service.ts`, `runtime.ts`, `service.test.ts`, `repository.db.test.ts` (step count 14); `src/config/constants.ts`; `docs/architecture/open-questions.md`.

## Risks and next steps

- The email sender must map `E-17` and vary on `stage`.
- The mark-paid endpoint (slice 6) should lock or update the deal row; the step's row lock then makes the two serialise. Not verified here because slice 6 is not merged.
- Verification results are in the PR description.
