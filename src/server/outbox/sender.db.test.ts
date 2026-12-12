import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { OUTBOX_BACKOFF_BASE_MS, OUTBOX_MAX_ATTEMPTS } from "@/config/constants";
import { hashInviteeEmail, newInviteToken, sealInviteToken } from "@/server/invites/token";
import { getOutboxCounts } from "@/server/outbox/counts";
import { runOutboxSender, type OutboxDeps, type OutboxLogEntry } from "@/server/outbox/sender";
import { TransportError, type EmailTransport, type OutboundEmail } from "@/server/outbox/transport";

// Real Postgres as bp_app, a fake transport, no network. The sender is run from several connections
// at once, as two overlapping ticks would.

const SECRET = "s".repeat(40);
const DAY = 86_400_000;
const START = new Date("2026-12-08T10:00:00.000Z");
let clock = START;
let database: TestDatabase;
let owner: Connection;
let app: Connection;
let racers: Connection[] = [];
let seq = 0;

// Behaves like Resend for a repeated idempotency key: the first send wins, a repeat returns the same id and delivers nothing new.
class FakeTransport implements EmailTransport {
  calls: OutboundEmail[] = [];
  delivered = new Map<string, string>();
  delayMs = 0;
  fail: (callNumber: number, email: OutboundEmail) => Error | undefined = () => undefined;

  async send(email: OutboundEmail): Promise<{ messageId: string }> {
    this.calls.push(email);
    if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    const failure = this.fail(this.calls.length, email);
    if (failure) throw failure;
    let id = this.delivered.get(email.idempotencyKey);
    if (!id) {
      id = `msg_${this.delivered.size + 1}`;
      this.delivered.set(email.idempotencyKey, id);
    }
    return { messageId: id };
  }
}

let transport: FakeTransport;
let logs: OutboxLogEntry[];

const deps = (connection: Connection, over: Partial<OutboxDeps> = {}): OutboxDeps => ({
  db: connection.db,
  transport,
  from: "Sender <login@mail.example.com>",
  appOrigin: "https://app.example.com",
  hashSecret: SECRET,
  dailyCap: 100,
  now: () => clock,
  random: () => 0.5,
  log: (entry) => logs.push(entry),
  ...over,
});

async function insertRow(over: { template?: string; payload?: Record<string, unknown>; to?: string; sendAfter?: Date } = {}): Promise<string> {
  seq += 1;
  const result = await owner.client.query(
    `insert into notifications_outbox (idempotency_key, to_email, template, payload, send_after)
     values ($1, $2, $3, $4::jsonb, $5) returning id`,
    [
      `test:${seq}`,
      over.to ?? `person${seq}@example.com`,
      over.template ?? "E-15",
      JSON.stringify(over.payload ?? { details: "Your statement is ready.", url: "https://app.example.com/s/1" }),
      (over.sendAfter ?? new Date(clock.getTime() - 60_000)).toISOString(),
    ],
  );
  return result.rows[0].id as string;
}

const rowOf = async (id: string) =>
  (await owner.client.query("select status, attempts, failure_class, send_after, sent_at, provider_message_id, payload from notifications_outbox where id = $1", [id])).rows[0];

const inviteRow = (over: { to?: string; sendAfter?: Date } = {}) => {
  const token = newInviteToken();
  return insertRow({
    template: "invite.send",
    ...over,
    payload: { invite_id: "i1", token_sealed: sealInviteToken(SECRET, token), expires_at: "2026-12-15T10:00:00.000Z", startup_name: "Acme", offer_title: "Launch video", founder_note: "Hello" },
  }).then((id) => ({ id, token }));
};

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  racers = await Promise.all([1, 2, 3, 4, 5].map(() => database.app()));
});

afterAll(async () => {
  await Promise.all(racers.map((c) => c.close()));
  await app?.close();
  await owner?.close();
  await database?.drop();
});

beforeEach(async () => {
  await owner.client.query("delete from notifications_outbox");
  await owner.client.query("delete from invite_suppressions");
  clock = START;
  transport = new FakeTransport();
  logs = [];
});

describe("exactly once", () => {
  it("sends a pending row exactly once under 5 concurrent runs", async () => {
    transport.delayMs = 40;
    const ids = await Promise.all(Array.from({ length: 6 }, () => insertRow()));
    const reports = await Promise.all(racers.map((c) => runOutboxSender(deps(c))));
    expect(reports.reduce((n, r) => n + r.sent, 0)).toBe(6);
    expect(transport.calls).toHaveLength(6);
    expect(new Set(transport.calls.map((c) => c.idempotencyKey)).size).toBe(6);
    for (const id of ids) {
      const row = await rowOf(id);
      expect(row.status).toBe("sent");
      expect(row.attempts).toBe(1);
      expect(row.provider_message_id).toMatch(/^msg_/);
      expect(row.sent_at).not.toBeNull();
    }
    // A later run finds nothing.
    expect((await runOutboxSender(deps(app))).stopped).toBe("empty");
    expect(transport.calls).toHaveLength(6);
  });

  it("passes the row's idempotency key and the rendered mail to the transport", async () => {
    await insertRow({ to: "to@example.com" });
    await runOutboxSender(deps(app));
    expect(transport.calls[0]).toMatchObject({ idempotencyKey: `test:${seq}`, to: "to@example.com", subject: "Your statement is ready" });
  });
});

describe("sealed invite tokens", () => {
  it("blanks the whole payload after a successful send, and the token is in the email only", async () => {
    const { id, token } = await inviteRow();
    await runOutboxSender(deps(app));
    const row = await rowOf(id);
    expect(row.status).toBe("sent");
    expect(row.payload).toEqual({});
    expect(JSON.stringify(row)).not.toContain(token);
    expect(transport.calls[0]?.text).toContain(`/invite/${token}`);
    expect(JSON.stringify(logs)).not.toContain(token);
    expect(JSON.stringify(logs)).not.toContain("@example.com");
  });

  it("does not blank it after a retryable failure, so the retry can still send it", async () => {
    const { id, token } = await inviteRow();
    transport.fail = (n) => (n === 1 ? new Error(`socket hang up for ${token}`) : undefined);
    await runOutboxSender(deps(app));
    const failed = await rowOf(id);
    expect(failed.status).toBe("queued");
    expect(failed.payload).toHaveProperty("token_sealed");
    expect(JSON.stringify(logs)).not.toContain(token);
    expect(JSON.stringify(failed)).not.toContain(token);
    clock = new Date(clock.getTime() + 2 * OUTBOX_BACKOFF_BASE_MS);
    await runOutboxSender(deps(app));
    expect((await rowOf(id)).status).toBe("sent");
    expect(transport.calls[1]?.text).toContain(`/invite/${token}`);
  });

  it("blanks it when the row will not be retried (permanent failure)", async () => {
    const { id } = await inviteRow();
    transport.fail = () => new TransportError("permanent", "provider_rejected");
    await runOutboxSender(deps(app));
    const row = await rowOf(id);
    expect(row.status).toBe("failed");
    expect(row.failure_class).toBe("provider_rejected");
    expect(row.payload).toEqual({});
  });

  it("marks an invitation whose payload was blanked (expired or revoked) suppressed, without sending", async () => {
    const id = await insertRow({ template: "invite.send", payload: {} });
    await runOutboxSender(deps(app));
    const row = await rowOf(id);
    expect(row.status).toBe("suppressed");
    expect(row.failure_class).toBe("payload_blanked");
    expect(transport.calls).toHaveLength(0);
  });

  it("does not send to an address on the invite suppression list", async () => {
    const { id } = await inviteRow({ to: "Nope@Example.com" });
    await owner.client.query("insert into invite_suppressions (email_hash) values ($1)", [hashInviteeEmail(SECRET, "nope@example.com")]);
    await runOutboxSender(deps(app));
    const row = await rowOf(id);
    expect(row.status).toBe("suppressed");
    expect(row.failure_class).toBe("address_suppressed");
    expect(row.payload).toEqual({});
    expect(transport.calls).toHaveLength(0);
  });
});

describe("retries", () => {
  it("retries a throwing transport with the backoff schedule, then marks the row failed after the last attempt", async () => {
    const id = await insertRow();
    transport.fail = () => new Error("boom");
    const delays: number[] = [];
    for (let attempt = 1; attempt <= OUTBOX_MAX_ATTEMPTS; attempt += 1) {
      const report = await runOutboxSender(deps(app));
      const row = await rowOf(id);
      expect(row.attempts).toBe(attempt);
      expect(row.failure_class).toBe("transport_error");
      if (attempt < OUTBOX_MAX_ATTEMPTS) {
        expect(report.retried).toBe(1);
        expect(row.status).toBe("queued");
        delays.push(new Date(row.send_after).getTime() - clock.getTime());
        // Not due yet: another run before the delay has passed does nothing.
        expect((await runOutboxSender(deps(app))).stopped).toBe("empty");
        clock = new Date(row.send_after);
      } else {
        expect(report.failed).toBe(1);
        expect(row.status).toBe("failed");
      }
    }
    // random() = 0.5 means no jitter: 30 minutes, then 60.
    expect(delays).toEqual([OUTBOX_BACKOFF_BASE_MS, OUTBOX_BACKOFF_BASE_MS * 2]);
    expect(transport.calls).toHaveLength(OUTBOX_MAX_ATTEMPTS);
    // A failed row is never picked up again.
    clock = new Date(clock.getTime() + 10 * DAY);
    await runOutboxSender(deps(app));
    expect(transport.calls).toHaveLength(OUTBOX_MAX_ATTEMPTS);
  });

  it("applies jitter within the bounds", async () => {
    const low = await insertRow();
    transport.fail = () => new Error("boom");
    await runOutboxSender(deps(app, { random: () => 0 }));
    const delay = new Date((await rowOf(low)).send_after).getTime() - clock.getTime();
    expect(delay).toBe(Math.round(OUTBOX_BACKOFF_BASE_MS * 0.8));
  });

  it("a transport that throws once loses nothing: the row is sent on the retry", async () => {
    const id = await insertRow();
    transport.fail = (n) => (n === 1 ? new Error("network down") : undefined);
    await runOutboxSender(deps(app));
    expect((await rowOf(id)).status).toBe("queued");
    clock = new Date(clock.getTime() + OUTBOX_BACKOFF_BASE_MS * 2);
    await runOutboxSender(deps(app));
    const row = await rowOf(id);
    expect(row.status).toBe("sent");
    expect(row.attempts).toBe(2);
    expect(row.failure_class).toBeNull();
  });

  it("a permanent rejection fails at once with its class", async () => {
    const id = await insertRow();
    transport.fail = () => new TransportError("permanent", "provider_rejected");
    await runOutboxSender(deps(app));
    expect(await rowOf(id)).toMatchObject({ status: "failed", failure_class: "provider_rejected", attempts: 1 });
  });
});

describe("daily cap", () => {
  it("defers the rest to the next UTC day, drops nothing, fails nothing, and sends them the next day", async () => {
    const ids = await Promise.all(Array.from({ length: 7 }, () => insertRow()));
    const first = await runOutboxSender(deps(app, { dailyCap: 3 }));
    expect(first).toMatchObject({ sent: 3, deferred: 4, stopped: "cap" });
    expect(transport.calls).toHaveLength(3);
    const midnight = new Date("2026-12-09T00:00:00.000Z").getTime();
    const rows = await Promise.all(ids.map(rowOf));
    expect(rows.filter((r) => r.status === "sent")).toHaveLength(3);
    const waiting = rows.filter((r) => r.status === "queued");
    expect(waiting).toHaveLength(4);
    for (const row of waiting) {
      expect(new Date(row.send_after).getTime()).toBeGreaterThanOrEqual(midnight);
      expect(new Date(row.send_after).getTime()).toBeLessThan(midnight + 1000);
    }
    expect(rows.some((r) => r.status === "failed")).toBe(false);

    // Same day, later: still capped, nothing new sent.
    clock = new Date("2026-12-08T23:00:00.000Z");
    expect((await runOutboxSender(deps(app, { dailyCap: 3 }))).sent).toBe(0);

    // The next day the cap resets: 3 more go, 1 is deferred again.
    clock = new Date("2026-12-09T00:05:00.000Z");
    const second = await runOutboxSender(deps(app, { dailyCap: 3 }));
    expect(second).toMatchObject({ sent: 3, deferred: 1 });
    clock = new Date("2026-12-10T00:05:00.000Z");
    expect((await runOutboxSender(deps(app, { dailyCap: 3 }))).sent).toBe(1);
    const finalRows = await Promise.all(ids.map(rowOf));
    expect(finalRows.every((r) => r.status === "sent")).toBe(true);
    expect(transport.calls).toHaveLength(7);
  });

  it("counts sends from the table across runs and connections, not from process memory", async () => {
    await Promise.all(Array.from({ length: 12 }, () => insertRow()));
    await runOutboxSender(deps(racers[0] as Connection, { dailyCap: 5, batchSize: 2 }));
    await runOutboxSender(deps(racers[1] as Connection, { dailyCap: 5, batchSize: 2 }));
    expect(transport.calls).toHaveLength(4);
    const third = await runOutboxSender(deps(racers[2] as Connection, { dailyCap: 5, batchSize: 2 }));
    expect(third.sent).toBe(1);
    expect(transport.calls).toHaveLength(5);
    expect((await owner.client.query("select count(*)::int n from notifications_outbox where status = 'queued'")).rows[0].n).toBe(7);
  });

  it("does not exceed the cap when 5 runs race", async () => {
    transport.delayMs = 20;
    await Promise.all(Array.from({ length: 12 }, () => insertRow()));
    await Promise.all(racers.map((c) => runOutboxSender(deps(c, { dailyCap: 4 }))));
    expect(transport.calls.length).toBeLessThanOrEqual(4);
    // Whoever lost the lock left the work to the winner; one more run reaches the cap.
    await runOutboxSender(deps(app, { dailyCap: 4 }));
    expect(transport.calls).toHaveLength(4);
    expect((await owner.client.query("select count(*)::int n from notifications_outbox where status = 'sent'")).rows[0].n).toBe(4);
    expect((await owner.client.query("select count(*)::int n from notifications_outbox where status in ('failed', 'suppressed')")).rows[0].n).toBe(0);
  });

  it("sends transactional mail before digests when the cap is tight, then oldest first", async () => {
    const old = new Date(clock.getTime() - 3 * DAY);
    const digest = await insertRow({ template: "E-22", sendAfter: old, payload: {} });
    const other = await insertRow({ template: "E-15", sendAfter: new Date(clock.getTime() - 2 * DAY) });
    const olderOther = await insertRow({ template: "E-15", sendAfter: new Date(clock.getTime() - 3 * DAY) });
    const invite = await inviteRow({ sendAfter: new Date(clock.getTime() - 60_000) });
    await runOutboxSender(deps(app, { dailyCap: 3 }));
    const status = async (id: string) => (await rowOf(id)).status;
    expect(await status(invite.id)).toBe("sent");
    expect(await status(olderOther)).toBe("sent");
    expect(await status(other)).toBe("sent");
    expect(await status(digest)).toBe("queued");
  });

  it("defers, without counting an attempt, when the provider reports its own quota", async () => {
    const ids = await Promise.all(Array.from({ length: 3 }, () => insertRow()));
    transport.fail = () => new TransportError("quota", "provider_quota");
    const report = await runOutboxSender(deps(app));
    expect(report).toMatchObject({ sent: 0, failed: 0, deferred: 3, stopped: "quota" });
    for (const id of ids) expect(await rowOf(id)).toMatchObject({ status: "queued", attempts: 0 });
    expect(transport.calls).toHaveLength(1);
  });
});

describe("isolation", () => {
  it("an unknown kind is failed with its class and does not block the other rows", async () => {
    const bad = await insertRow({ template: "E-99", sendAfter: new Date(clock.getTime() - 5 * DAY) });
    const bad2 = await insertRow({ template: "E-15", payload: {} });
    const good = await Promise.all([insertRow(), insertRow()]);
    const report = await runOutboxSender(deps(app));
    expect(report).toMatchObject({ sent: 2, failed: 2 });
    expect(await rowOf(bad)).toMatchObject({ status: "failed", failure_class: "unknown_kind", attempts: 0 });
    expect(await rowOf(bad2)).toMatchObject({ status: "failed", failure_class: "render_failed" });
    for (const id of good) expect((await rowOf(id)).status).toBe("sent");
  });

  it("a row whose send keeps failing does not stop the rest of the batch", async () => {
    const first = await insertRow({ sendAfter: new Date(clock.getTime() - 3 * DAY) });
    const rest = await Promise.all([insertRow(), insertRow()]);
    transport.fail = (_n, email) => (email.idempotencyKey === `test:${seq - 2}` ? new Error("boom") : undefined);
    const report = await runOutboxSender(deps(app));
    expect(report).toMatchObject({ sent: 2, retried: 1 });
    expect((await rowOf(first)).status).toBe("queued");
    for (const id of rest) expect((await rowOf(id)).status).toBe("sent");
  });
});

describe("crash between the transport and the database mark", () => {
  it("leaves the row queued, and the retry reuses the same idempotency key so the provider does not deliver twice", async () => {
    const id = await insertRow();
    let nowCalls = 0;
    // The first run dies while marking the row sent (now() is read for sent_at after the transport accepted).
    const crashing = deps(app, {
      now: () => {
        nowCalls += 1;
        if (nowCalls === 2) throw new Error("process died");
        return clock;
      },
    });
    await expect(runOutboxSender(crashing)).rejects.toThrow("process died");
    expect(transport.calls).toHaveLength(1);
    expect((await rowOf(id)).status).toBe("queued");

    await runOutboxSender(deps(app));
    expect(transport.calls).toHaveLength(2);
    expect(transport.calls[1]?.idempotencyKey).toBe(transport.calls[0]?.idempotencyKey);
    // The provider kept one delivery for that key; our table says sent once.
    expect(transport.delivered.size).toBe(1);
    expect((await rowOf(id)).status).toBe("sent");
  });
});

describe("logs and counts", () => {
  it("logs only event, row id, status, duration and failure class", async () => {
    await insertRow({ to: "secret.person@example.com" });
    await insertRow({ template: "E-99" });
    await runOutboxSender(deps(app));
    const rowLogs = logs.filter((l) => l.event === "outbox.row");
    expect(rowLogs).toHaveLength(2);
    for (const entry of rowLogs) expect(Object.keys(entry).sort()).toEqual(["duration_ms", "event", "failure_class", "row_id", "status"]);
    expect(JSON.stringify(logs)).not.toContain("secret.person");
    expect(logs.at(-1)).toMatchObject({ event: "outbox.run", sent: 1, failed: 1, stopped: "empty" });
  });

  it("reports counts for the operator", async () => {
    await Promise.all(Array.from({ length: 4 }, () => insertRow()));
    await insertRow({ template: "E-99", sendAfter: new Date(clock.getTime() - 30_000) });
    await runOutboxSender(deps(app, { dailyCap: 2 }));
    const counts = await getOutboxCounts(app.db, clock, 2);
    expect(counts).toMatchObject({
      queued_due: 0,
      queued_later: 3,
      sent_today: 2,
      daily_cap: 2,
      remaining_today: 0,
      sent_total: 2,
      failed: 0,
      suppressed: 0,
      by_failure_class: {},
    });
    const next = await getOutboxCounts(app.db, new Date("2026-12-09T00:10:00.000Z"), 2);
    expect(next).toMatchObject({ queued_due: 3, queued_later: 0, sent_today: 0, remaining_today: 2 });
    expect(next.oldest_due_at).not.toBeNull();
    await runOutboxSender(deps(app, { dailyCap: 10, now: () => new Date("2026-12-09T00:10:00.000Z") }));
    const after = await getOutboxCounts(app.db, new Date("2026-12-09T00:10:00.000Z"), 10);
    expect(after).toMatchObject({ failed: 1, by_failure_class: { unknown_kind: 1 } });
  });
});
