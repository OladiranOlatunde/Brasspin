import "server-only";
import { Resend } from "resend";
import { readOutboxEnv } from "@/config/env";
import type { Database } from "@/db/connect";
import { getOutboxCounts, type OutboxCounts } from "@/server/outbox/counts";
import { runOutboxSender, type OutboxRunReport } from "@/server/outbox/sender";
import { createResendTransport } from "@/server/outbox/transport";

// Wiring for the tick. Nothing runs at import time. The tick registers the sender as one more step:
//
//   { step: "email_outbox", run: async () => (await sendDueEmails(db, { shouldStop })).sent }
//
// (a StepName entry, one plan entry, and the db handle the tick already has). It is not registered
// here because src/server/tick/service.ts is shared with the statement, reminder and overdue steps.

export async function sendDueEmails(db: Database, options: { shouldStop?: () => boolean } = {}): Promise<OutboxRunReport> {
  const env = readOutboxEnv();
  return runOutboxSender({
    db,
    transport: createResendTransport(new Resend(env.resendKey)),
    from: env.emailFrom,
    appOrigin: env.appOrigin,
    hashSecret: env.hashSecret,
    dailyCap: env.dailyCap,
    now: () => new Date(),
    random: Math.random,
    log: (entry) => console.log(JSON.stringify(entry)),
    shouldStop: options.shouldStop,
  });
}

// For the operator view: counts only.
export async function readOutboxCounts(db: Database): Promise<OutboxCounts> {
  return getOutboxCounts(db, new Date(), readOutboxEnv().dailyCap);
}
