import { sql } from "drizzle-orm";
import {
  OUTBOX_BATCH_SIZE,
  OUTBOX_BULK_TEMPLATES,
  OUTBOX_MAX_ATTEMPTS,
  OUTBOX_SENDER_LOCK_KEY,
  OUTBOX_TRANSACTIONAL_TEMPLATES,
} from "@/config/constants";
import type { Database } from "@/db/connect";
import { hashInviteeEmail } from "@/server/invites/token";
import { backoffDelayMs, nextUtcDayStart, utcDayStart } from "@/server/outbox/backoff";
import { renderOutboxEmail, RenderError } from "@/server/outbox/render";
import { TransportError, type EmailTransport } from "@/server/outbox/transport";

// The email outbox sender (PRD T15, F-21). One call to runOutboxSender sends due rows of
// notifications_outbox through the injected transport. It is safe to call from the tick, twice at
// once, or again after a crash.
//
// How it stays safe:
// - One database transaction per row. It first takes a transaction-level advisory lock (a run that
//   cannot get it stops: another run is sending), counts today's sends FROM THE TABLE for the daily
//   cap, then selects the next due row FOR UPDATE SKIP LOCKED. The row lock and the advisory lock are
//   held until the row is marked, so two runs never send the same row and never overshoot the cap.
// - The row is marked sent only after the transport accepted it. The Resend idempotency key is the
//   row's own key.
// - Delivery is AT LEAST ONCE. If the process dies after Resend accepted the email and before the
//   transaction commits, the row is still queued and goes out again on the next run. The idempotency
//   key makes Resend return the first result instead of sending twice, but only inside Resend's
//   24-hour window; after that a duplicate is possible. The cap count can be one short in that case.
// - At the cap, remaining due rows are not touched except to move send_after to 00:00 UTC of the next
//   day (keeping their order). They stay queued: never failed, never dropped.

export type OutboxLogEntry = {
  event: "outbox.row" | "outbox.run";
  row_id?: string;
  status?: string;
  failure_class?: string | null;
  duration_ms: number;
  // run summary
  sent?: number;
  retried?: number;
  failed?: number;
  suppressed?: number;
  deferred?: number;
  stopped?: StopReason;
};

export type StopReason = "empty" | "cap" | "quota" | "busy" | "batch" | "budget";

export type OutboxDeps = {
  db: Database;
  transport: EmailTransport;
  from: string;
  appOrigin: string;
  // INVITE_HASH_SECRET: opens the sealed invite token and keys the suppression hash.
  hashSecret: string;
  dailyCap: number;
  now: () => Date;
  // In [0, 1), for the backoff jitter.
  random: () => number;
  // Structured logs only: event, row id, status, duration, failure class. Never an address, payload or token.
  log: (entry: OutboxLogEntry) => void;
  batchSize?: number;
  // Checked before each row, so the tick's time budget is respected.
  shouldStop?: () => boolean;
};

export type OutboxRunReport = {
  sent: number;
  retried: number;
  failed: number;
  suppressed: number;
  // Rows moved to the next UTC day because the cap (or the provider's quota) was reached.
  deferred: number;
  stopped: StopReason;
};

type RowOutcome = "sent" | "retry" | "failed" | "suppressed";

type Step =
  | { kind: "busy" }
  | { kind: "empty" }
  | { kind: "limit"; reason: "cap" | "quota"; deferred: number }
  | { kind: "row"; id: string; outcome: RowOutcome; failureClass: string | null; durationMs: number };

type Row = { id: string; idempotency_key: string; to_email: string; template: string; payload: Record<string, unknown>; attempts: number };

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  Array.isArray(result) ? result : ((result as { rows?: Record<string, unknown>[] }).rows ?? []);

const textList = (items: readonly string[]) => sql.join(items.map((item) => sql`${item}`), sql`, `);

// 0 transactional, 1 everything else, 2 digests and outreach. Smaller is sent first.
const PRIORITY = sql`case when template in (${textList(OUTBOX_TRANSACTIONAL_TEMPLATES)}) then 0 when template in (${textList(OUTBOX_BULK_TEMPLATES)}) then 2 else 1 end`;

// A payload that holds a sealed token is cleared completely once the row will not be sent again.
const BLANK_IF_SEALED = sql`case when jsonb_exists(payload, 'token_sealed') then '{}'::jsonb else payload end`;

const iso = (date: Date) => date.toISOString();

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

// Moves every due queued row to just after 00:00 UTC of the next day, one millisecond apart in
// priority order, so the order is kept. Returns how many were moved.
async function deferDueRows(tx: Tx, now: Date): Promise<number> {
  const next = nextUtcDayStart(now);
  const moved = await tx.execute(sql`
    with ranked as (
      select id, row_number() over (order by ${PRIORITY}, send_after, id) as rn
      from notifications_outbox
      where status = 'queued' and send_after <= ${iso(now)}::timestamptz
    )
    update notifications_outbox o
    set send_after = ${iso(next)}::timestamptz + ranked.rn * interval '1 millisecond'
    from ranked
    where o.id = ranked.id and o.status = 'queued'
    returning o.id
  `);
  return rowsOf(moved).length;
}

async function processNext(deps: OutboxDeps): Promise<Step> {
  return deps.db.transaction(async (tx): Promise<Step> => {
    const lock = rowsOf(await tx.execute(sql`select pg_try_advisory_xact_lock(${OUTBOX_SENDER_LOCK_KEY}) as ok`))[0];
    if (!lock || lock.ok !== true) return { kind: "busy" };

    const now = deps.now();
    const sentToday = Number(
      rowsOf(
        await tx.execute(sql`
          select count(*)::int as n from notifications_outbox
          where status = 'sent' and sent_at >= ${iso(utcDayStart(now))}::timestamptz
        `),
      )[0]?.n ?? 0,
    );
    if (sentToday >= deps.dailyCap) {
      return { kind: "limit", reason: "cap", deferred: await deferDueRows(tx, now) };
    }

    const found = rowsOf(
      await tx.execute(sql`
        select id, idempotency_key, to_email, template, payload, attempts
        from notifications_outbox
        where status = 'queued' and send_after <= ${iso(now)}::timestamptz
        order by ${PRIORITY}, send_after, id
        limit 1
        for update skip locked
      `),
    )[0] as Row | undefined;
    if (!found) return { kind: "empty" };

    const startedAt = Date.now();
    const done = (outcome: RowOutcome, failureClass: string | null): Step => ({
      kind: "row",
      id: found.id,
      outcome,
      failureClass,
      durationMs: Date.now() - startedAt,
    });

    // A row that will not be sent again: no more retries, so a sealed token is cleared too.
    const closeRow = async (status: "failed" | "suppressed", failureClass: string, attempts: number): Promise<void> => {
      await tx.execute(sql`
        update notifications_outbox
        set status = ${status}, failure_class = ${failureClass}, attempts = ${attempts}, payload = ${BLANK_IF_SEALED}
        where id = ${found.id}
      `);
    };

    // An address that said "I don't know this person" (ADR-038) gets no invitation, whoever asks.
    if (found.template === "invite.send") {
      const hit = rowsOf(
        await tx.execute(sql`select 1 as hit from invite_suppressions where email_hash = ${hashInviteeEmail(deps.hashSecret, found.to_email)} limit 1`),
      );
      if (hit.length > 0) {
        await closeRow("suppressed", "address_suppressed", found.attempts);
        return done("suppressed", "address_suppressed");
      }
    }

    let email;
    try {
      email = renderOutboxEmail(found.template, found.payload ?? {}, { appOrigin: deps.appOrigin, hashSecret: deps.hashSecret });
    } catch (error) {
      const failureClass = error instanceof RenderError ? error.failureClass : "render_failed";
      // A blanked invitation (expired or revoked) is not a failure: there is simply nothing to send.
      if (failureClass === "payload_blanked") {
        await closeRow("suppressed", failureClass, found.attempts);
        return done("suppressed", failureClass);
      }
      await closeRow("failed", failureClass, found.attempts);
      return done("failed", failureClass);
    }

    const attempt = found.attempts + 1;
    let messageId: string;
    try {
      // Only the transport call is inside this try: a failure to write the result below must not be taken for a failed send.
      ({ messageId } = await deps.transport.send({
        idempotencyKey: found.idempotency_key,
        from: deps.from,
        to: found.to_email,
        subject: email.subject,
        html: email.html,
        text: email.text,
      }));
    } catch (error) {
      const failure = error instanceof TransportError ? error : new TransportError("retry", "transport_error");
      if (failure.kind === "quota") {
        // The provider's own limit: wait for tomorrow, and this attempt does not count.
        return { kind: "limit", reason: "quota", deferred: await deferDueRows(tx, now) };
      }
      if (failure.kind === "permanent" || attempt >= OUTBOX_MAX_ATTEMPTS) {
        await closeRow("failed", failure.failureClass, attempt);
        return done("failed", failure.failureClass);
      }
      const retryAt = new Date(deps.now().getTime() + backoffDelayMs(attempt, deps.random()));
      await tx.execute(sql`
        update notifications_outbox
        set send_after = ${iso(retryAt)}::timestamptz, attempts = ${attempt}, failure_class = ${failure.failureClass}
        where id = ${found.id}
      `);
      return done("retry", failure.failureClass);
    }

    await tx.execute(sql`
      update notifications_outbox
      set status = 'sent', sent_at = ${iso(deps.now())}::timestamptz, provider_message_id = ${messageId},
          attempts = ${attempt}, failure_class = null, payload = ${BLANK_IF_SEALED}
      where id = ${found.id}
    `);
    return done("sent", null);
  });
}

export async function runOutboxSender(deps: OutboxDeps): Promise<OutboxRunReport> {
  const runStarted = Date.now();
  const limit = deps.batchSize ?? OUTBOX_BATCH_SIZE;
  const report: OutboxRunReport = { sent: 0, retried: 0, failed: 0, suppressed: 0, deferred: 0, stopped: "batch" };

  for (let handled = 0; handled < limit; ) {
    if (deps.shouldStop?.()) {
      report.stopped = "budget";
      break;
    }
    const step = await processNext(deps);
    if (step.kind === "busy" || step.kind === "empty") {
      report.stopped = step.kind;
      break;
    }
    if (step.kind === "limit") {
      report.deferred += step.deferred;
      report.stopped = step.reason;
      break;
    }
    handled += 1;
    if (step.outcome === "sent") report.sent += 1;
    else if (step.outcome === "retry") report.retried += 1;
    else if (step.outcome === "failed") report.failed += 1;
    else report.suppressed += 1;
    deps.log({
      event: "outbox.row",
      row_id: step.id,
      status: step.outcome === "retry" ? "queued" : step.outcome,
      failure_class: step.failureClass,
      duration_ms: step.durationMs,
    });
  }

  deps.log({
    event: "outbox.run",
    duration_ms: Date.now() - runStarted,
    sent: report.sent,
    retried: report.retried,
    failed: report.failed,
    suppressed: report.suppressed,
    deferred: report.deferred,
    stopped: report.stopped,
  });
  return report;
}
