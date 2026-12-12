import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { DELIVERABLE_SPACING_DAYS, INVITE_MAX_PENDING_PER_OFFER, INVITE_RESEND_COOLDOWN_MINUTES, INVITE_TTL_DAYS } from "@/config/constants";
import { makeOfferRow, makeStartup, USER_A, USER_B } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import { createInviteService } from "@/server/invites/service";
import { hashInviteToken, openSealedInviteToken, newInviteToken } from "@/server/invites/token";

// Real Postgres as bp_app: the invite SQL and service together (ADR-038, proposed).

const USER_C = "33333333-3333-4333-8333-333333333333";
const OFFER = "55555555-5555-4555-8555-555555555555";
const FULL_OFFER = "55555555-5555-4555-8555-555555555556";
const SECRET = "x".repeat(40);
const DAY = 86_400_000;
let clock = new Date("2026-12-04T12:00:00.000Z");
let database: TestDatabase;
let owner: Connection;
let app: Connection;
let racers: Connection[] = [];
let ids = 0;
let lastToken = "";
const newId = () => `66666666-6666-4666-8666-${String(++ids).padStart(12, "0")}`;
const tokens: string[] = [];

const service = (connection: Connection = app) =>
  createInviteService({
    repo: createDrizzleInviteRepository(connection.db),
    now: () => clock,
    newId,
    newToken: () => {
      lastToken = newInviteToken();
      tokens.push(lastToken);
      return lastToken;
    },
    hashSecret: SECRET,
    randomSuffix: () => "abcd",
  });

const input = (email: string) => ({ email, note: null, promo_code: null });
const accept = { display_name: "Bea Creator", adult_attested: true };

async function invite(email: string): Promise<{ id: string; token: string }> {
  const result = await service().createInvite(USER_A, OFFER, input(email), "req");
  if (!result.ok) throw new Error(result.message);
  return { id: result.value.invite_id, token: lastToken };
}

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  racers = await Promise.all([database.app(), database.app(), database.app(), database.app()]);
  for (const [id, email] of [
    [USER_A, "founder@example.com"],
    [USER_B, "bea@example.com"],
    [USER_C, "cy@example.com"],
  ] as const) {
    await owner.db.insert(users).values({ id, email });
  }
  await owner.db.insert(startups).values(makeStartup());
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER, slug: "videos-abcd", status: "live", slotsTotal: 3 }));
  await owner.db.insert(offers).values(makeOfferRow({ id: FULL_OFFER, slug: "full-abcd", status: "live", slotsTotal: 1, slotsFilled: 1 }));
});

afterAll(async () => {
  await Promise.all(racers.map((c) => c.close()));
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("create", () => {
  it("stores only hashes, queues one email through the outbox, audits it, and makes no deal", async () => {
    const made = await invite("bea@example.com");
    const row = (await owner.client.query("select token_hash, invitee_email_hash, status, expires_at from deal_invites where id = $1", [made.id])).rows[0];
    expect(row.token_hash).toBe(hashInviteToken(made.token));
    expect(JSON.stringify(row)).not.toContain(made.token);
    expect(row.status).toBe("pending");
    expect(new Date(row.expires_at).getTime()).toBe(clock.getTime() + INVITE_TTL_DAYS * DAY);
    const outbox = await owner.client.query("select template, to_email from notifications_outbox where idempotency_key = $1", [`invite:${made.id}:send:1`]);
    expect(outbox.rows).toEqual([{ template: "invite.send", to_email: "bea@example.com" }]);
    // The raw token is never in the outbox: it is sealed, and only this secret opens it.
    const sealedRow = (await owner.client.query("select payload from notifications_outbox where idempotency_key = $1", [`invite:${made.id}:send:1`])).rows[0];
    expect(JSON.stringify(sealedRow.payload)).not.toContain(made.token);
    expect(openSealedInviteToken(SECRET, sealedRow.payload.token_sealed)).toBe(made.token);
    const audits = await owner.client.query("select action from audit_log where entity_id = $1", [made.id]);
    expect(audits.rows.map((r) => r.action)).toContain("invite.create");
    expect((await owner.client.query("select count(*)::int n from deals")).rows[0].n).toBe(0);
  });

  it("refuses a second pending invite to the same address", async () => {
    const again = await service().createInvite(USER_A, OFFER, input("Bea@Example.com"), "req");
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.code).toBe("state_conflict");
  });

  it("is a 404 for anyone but the owner, and for an offer with no free spot", async () => {
    const other = await service().createInvite(USER_B, OFFER, input("x@example.com"), "req");
    expect(!other.ok && other.code).toBe("not_found");
    const full = await service().createInvite(USER_A, FULL_OFFER, input("x@example.com"), "req");
    expect(!full.ok && full.code).toBe("state_conflict");
  });
});

describe("accept", () => {
  it("rejects a signed-in user whose address is not the invited one, and creates no deal", async () => {
    const made = await invite("cy@example.com");
    const wrong = await service().acceptInvite(USER_B, made.token, accept, "req");
    expect(!wrong.ok && wrong.code).toBe("forbidden");
    expect((await owner.client.query("select count(*)::int n from deals")).rows[0].n).toBe(0);
    await service().revokeInvite(USER_A, OFFER, made.id, "req");
  });

  it("creates the deal in awaiting_confirmation once, and a replay by the same user returns it", async () => {
    const pending = (await owner.client.query("select id from deal_invites where status='pending' and invitee_email = 'bea@example.com'")).rows[0];
    expect(pending).toBeDefined();
    // the token for the first bea invite
    const token = tokens[0]!;
    const first = await service().acceptInvite(USER_B, token, accept, "req");
    expect(first.ok && first.value.created).toBe(true);
    const deal = (await owner.client.query("select status, confirm_by from deals")).rows;
    expect(deal).toHaveLength(1);
    expect(deal[0].status).toBe("awaiting_confirmation");
    expect((await owner.client.query("select slots_filled from offers where id=$1", [OFFER])).rows[0].slots_filled).toBe(1);

    const replay = await service().acceptInvite(USER_B, token, accept, "req");
    expect(replay.ok && replay.value.created).toBe(false);
    expect(replay.ok && first.ok && replay.value.deal_id).toBe(first.ok && first.value.deal_id);
    expect((await owner.client.query("select count(*)::int n from deals")).rows[0].n).toBe(1);
  });

  it("answers a used token the same as an unknown one for anyone else", async () => {
    const used = await service().acceptInvite(USER_C, tokens[0]!, accept, "req");
    const unknown = await service().acceptInvite(USER_C, newInviteToken(), accept, "req");
    expect(!used.ok && used.code).toBe("not_found");
    expect(!unknown.ok && unknown.code).toBe("not_found");
    expect(!used.ok && !unknown.ok && used.message === unknown.message).toBe(true);
  });

  it("two simultaneous accepts of one token make one deal", async () => {
    const made = await invite("cy@example.com");
    // cy needs a matching user; accept as USER_C twice at once
    const [a, b] = await Promise.all([
      service(racers[0]).acceptInvite(USER_C, made.token, accept, "r1"),
      service(racers[1]).acceptInvite(USER_C, made.token, accept, "r2"),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect((await owner.client.query("select count(*)::int n from deals where creator_id in (select id from creators where user_id=$1)", [USER_C])).rows[0].n).toBe(1);
  });

  it("eight simultaneous first accepts by a user with no creator profile all succeed: one profile, one deal, no 500", async () => {
    const RACERS = 8;
    const USER_D = "44444444-4444-4444-8444-444444444444";
    await owner.db.insert(users).values({ id: USER_D, email: "dee@example.com" });
    const RACE_OFFER = "55555555-5555-4555-8555-5555555555a7";
    await owner.db.insert(offers).values(makeOfferRow({ id: RACE_OFFER, slug: "first-accept-abcd", status: "live", slotsTotal: 3 }));
    const sent = await service().createInvite(USER_A, RACE_OFFER, input("dee@example.com"), "req");
    if (!sent.ok) throw new Error(sent.message);
    const made = { token: lastToken };
    const results = await inParallel(RACERS, (connection, i) => service(connection).acceptInvite(USER_D, made.token, { display_name: "Dee Creator", adult_attested: true }, `race${i}`));
    const failures = results.filter((r) => !r.ok).map((r) => (r.ok ? "" : `${r.code}:${r.message}`));
    expect(failures).toEqual([]);
    expect(results.filter((r) => r.ok && r.value.created)).toHaveLength(1);
    expect(new Set(results.map((r) => (r.ok ? r.value.deal_id : ""))).size).toBe(1);
    expect((await owner.client.query("select count(*)::int n from creators where user_id=$1", [USER_D])).rows[0].n).toBe(1);
    expect((await owner.client.query("select count(*)::int n from deals where creator_id in (select id from creators where user_id=$1)", [USER_D])).rows[0].n).toBe(1);
  });
});

describe("expiry, revoke, decline", () => {
  it("an expired token is not open, and the tick marks it expired without making a deal", async () => {
    const before = (await owner.client.query("select count(*)::int n from deals")).rows[0].n;
    const made = await invite("late@example.com");
    clock = new Date(clock.getTime() + (INVITE_TTL_DAYS + 1) * DAY);
    const view = await service().viewInvite(made.token);
    expect(!view.ok && view.code).toBe("not_found");
    const late = await owner.db.insert(users).values({ id: "77777777-7777-4777-8777-777777777777", email: "late@example.com" }).returning();
    expect(late).toHaveLength(1);
    const tooLate = await service().acceptInvite("77777777-7777-4777-8777-777777777777", made.token, accept, "req");
    expect(!tooLate.ok && tooLate.code).toBe("not_found");
    const expired = await service().expirePending(100, "tick");
    expect(expired).toContain(made.id);
    // Expiry blanks the sealed token in the outbox.
    expect((await owner.client.query("select payload from notifications_outbox where idempotency_key = $1", [`invite:${made.id}:send:1`])).rows[0].payload).toEqual({});
    expect((await owner.client.query("select status from deal_invites where id=$1", [made.id])).rows[0].status).toBe("expired");
    expect((await owner.client.query("select count(*)::int n from deals")).rows[0].n).toBe(before);
  });

  it("revoke kills the link; decline by token needs no session", async () => {
    const a = await invite("r1@example.com");
    const revoked = await service().revokeInvite(USER_A, OFFER, a.id, "req");
    expect(revoked.ok && revoked.value.status).toBe("revoked");
    expect((await service().viewInvite(a.token)).ok).toBe(false);
    const b = await invite("r2@example.com");
    expect((await service().declineInvite(b.token, "req")).ok).toBe(true);
    expect((await service().declineInvite(b.token, "req")).ok).toBe(false);
  });
});

describe("pending cap", () => {
  it("allows 10 pending invitations per offer and refuses the 11th", async () => {
    await owner.client.query("update deal_invites set status='revoked' where status='pending'");
    for (let i = 0; i < INVITE_MAX_PENDING_PER_OFFER; i += 1) await invite(`cap${i}@example.com`);
    const over = await service().createInvite(USER_A, OFFER, input("cap-over@example.com"), "req");
    expect(!over.ok && over.code).toBe("state_conflict");
    const pending = await owner.client.query("select count(*)::int n from deal_invites where offer_id=$1 and status='pending'", [OFFER]);
    expect(pending.rows[0].n).toBe(INVITE_MAX_PENDING_PER_OFFER);
  });
});

// Each parallel create needs its own connection: one connection runs one transaction at a time.
async function inParallel<T>(count: number, run: (connection: Connection, i: number) => Promise<T>): Promise<T[]> {
  const connections = await Promise.all(Array.from({ length: count }, () => database.app()));
  try {
    return await Promise.all(connections.map((connection, i) => run(connection, i)));
  } finally {
    await Promise.all(connections.map((c) => c.close()));
  }
}

const rowCounts = async (offerId: string) =>
  (
    await owner.client.query(
      `select (select count(*)::int from deal_invites where offer_id = $1) as invites,
              (select count(*)::int from deal_invites where offer_id = $1 and status = 'pending') as pending,
              (select count(*)::int from notifications_outbox o join deal_invites d on o.idempotency_key like 'invite:' || d.id::text || ':%'
                 where d.offer_id = $1 and o.status = 'queued') as queued`,
      [offerId],
    )
  ).rows[0] as { invites: number; pending: number; queued: number };

describe("pending cap under concurrency", () => {
  const CAP_OFFER = "55555555-5555-4555-8555-5555555555a1";
  const OTHER_OFFER = "55555555-5555-4555-8555-5555555555a2";
  const RACERS = 12;

  beforeAll(async () => {
    await owner.db.insert(offers).values(makeOfferRow({ id: CAP_OFFER, slug: "cap-race-abcd", status: "live", slotsTotal: 3 }));
    await owner.db.insert(offers).values(makeOfferRow({ id: OTHER_OFFER, slug: "cap-other-abcd", status: "live", slotsTotal: 3 }));
  });

  it("with one place left, parallel creates fill exactly the cap, the rest get the cap error, and no extra row exists", async () => {
    for (let i = 0; i < INVITE_MAX_PENDING_PER_OFFER - 1; i += 1) {
      const made = await service().createInvite(USER_A, CAP_OFFER, input(`seed${i}@example.com`), "req");
      expect(made.ok).toBe(true);
    }
    const results = await inParallel(RACERS, (connection, i) => service(connection).createInvite(USER_A, CAP_OFFER, input(`race${i}@example.com`), "req"));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const refused = results.filter((r) => !r.ok);
    expect(refused).toHaveLength(RACERS - 1);
    for (const r of refused) {
      expect(!r.ok && r.code).toBe("state_conflict");
      expect(!r.ok && r.message).toContain(`${INVITE_MAX_PENDING_PER_OFFER} pending invitations`);
    }
    // No withdrawn leftovers either: a refused create writes nothing.
    expect(await rowCounts(CAP_OFFER)).toEqual({ invites: INVITE_MAX_PENDING_PER_OFFER, pending: INVITE_MAX_PENDING_PER_OFFER, queued: INVITE_MAX_PENDING_PER_OFFER });
  });

  it("different offers do not block each other: both reach their own cap at the same time", async () => {
    await owner.client.query("update deal_invites set status = 'revoked' where offer_id = $1", [CAP_OFFER]);
    const results = await inParallel(2 * RACERS, (connection, i) =>
      service(connection).createInvite(USER_A, i % 2 === 0 ? CAP_OFFER : OTHER_OFFER, input(`dual${i}@example.com`), "req"),
    );
    const okFor = (parity: number) => results.filter((r, i) => r.ok && i % 2 === parity).length;
    expect(okFor(0)).toBe(INVITE_MAX_PENDING_PER_OFFER);
    expect(okFor(1)).toBe(INVITE_MAX_PENDING_PER_OFFER);
    expect(await rowCounts(CAP_OFFER)).toMatchObject({ pending: INVITE_MAX_PENDING_PER_OFFER });
    expect(await rowCounts(OTHER_OFFER)).toMatchObject({ pending: INVITE_MAX_PENDING_PER_OFFER });
  });

  it("one offer's lock is not held by another offer's transaction", async () => {
    const [holder, other] = await Promise.all([database.app(), database.app()]);
    try {
      await holder.client.query("begin");
      await holder.client.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [CAP_OFFER]);
      // CAP_OFFER is locked by an open transaction; a create on OTHER_OFFER must still finish.
      await owner.client.query("update deal_invites set status = 'revoked' where offer_id = $1", [OTHER_OFFER]);
      const done = await Promise.race([
        service(other).createInvite(USER_A, OTHER_OFFER, input("free@example.com"), "req").then((r) => (r.ok ? "created" : r.code)),
        new Promise<string>((resolve) => setTimeout(() => resolve("blocked"), 3000)),
      ]);
      expect(done).toBe("created");
    } finally {
      await holder.client.query("rollback");
      await Promise.all([holder.close(), other.close()]);
    }
  });
});

describe("entitlement (ADR-035)", () => {
  it("an invite needs an entitlement at the moment it is sent: 402, nothing stored, nothing queued", async () => {
    await owner.client.query("update deal_invites set status='revoked' where status='pending'");
    const before = (await owner.client.query("select (select count(*)::int from deal_invites) invites, (select count(*)::int from notifications_outbox) mail")).rows[0];
    const gated = createInviteService({
      repo: createDrizzleInviteRepository(app.db),
      now: () => clock,
      newId,
      newToken: newInviteToken,
      hashSecret: SECRET,
      randomSuffix: () => "abcd",
      passes: { checkDeal: async () => ({ ok: false, code: "payment_required", message: "needs a pass", details: { reason: "pass_deals_used" } }) },
    });
    const result = await gated.createInvite(USER_A, OFFER, input("nopass@example.com"), "req");
    expect(!result.ok && result.code).toBe("payment_required");
    const after = (await owner.client.query("select (select count(*)::int from deal_invites) invites, (select count(*)::int from notifications_outbox) mail")).rows[0];
    expect(after).toEqual(before);
  });
});

describe("founder and creator views (founder list of 7 Dec)", () => {
  const OFFER_2 = "55555555-5555-4555-8555-555555555557";

  beforeAll(async () => {
    await owner.db.insert(offers).values(makeOfferRow({ id: OFFER_2, slug: "second-abcd", status: "live", slotsTotal: 3 }));
  });

  it("create and resend carry the private link once; the list never does; delivery state follows the outbox", async () => {
    const made = await service().createInvite(USER_A, OFFER_2, input("track@example.com"), "req");
    if (!made.ok) throw new Error(made.message);
    expect(made.value.private_link_path).toBe(`/invite/${lastToken}`);
    expect(made.value).toMatchObject({ delivery_state: "pending", accepted_deal_id: null });

    const listed = await service().listInvites(USER_A, OFFER_2);
    if (!listed.ok) throw new Error(listed.message);
    const row = listed.value.items.find((item) => item.invite_id === made.value.invite_id);
    expect(row).toMatchObject({ delivery_state: "pending", accepted_deal_id: null });
    expect(JSON.stringify(listed.value)).not.toContain("private_link_path");
    expect(JSON.stringify(listed.value)).not.toContain(lastToken);

    for (const [outbox, state] of [["sent", "sent"], ["failed", "failed"], ["suppressed", "not_sent"]] as const) {
      await owner.client.query("update notifications_outbox set status = $1 where idempotency_key = $2", [outbox, `invite:${made.value.invite_id}:send:1`]);
      const again = await service().listInvites(USER_A, OFFER_2);
      if (!again.ok) throw new Error(again.message);
      expect(again.value.items.find((item) => item.invite_id === made.value.invite_id)?.delivery_state).toBe(state);
    }

    clock = new Date(clock.getTime() + (INVITE_RESEND_COOLDOWN_MINUTES + 1) * 60_000);
    const resent = await service().resendInvite(USER_A, OFFER_2, made.value.invite_id, "req");
    if (!resent.ok) throw new Error(resent.message);
    expect(resent.value.private_link_path).toBe(`/invite/${lastToken}`);
    expect(resent.value).toMatchObject({ send_count: 2, delivery_state: "pending" });
    await service().revokeInvite(USER_A, OFFER_2, made.value.invite_id, "req");
  });

  it("refuses a resend to an address that has opted out since the invitation was sent", async () => {
    const made = await service().createInvite(USER_A, OFFER_2, input("optout@example.com"), "req");
    if (!made.ok) throw new Error(made.message);
    await owner.client.query("insert into invite_suppressions (email_hash) select invitee_email_hash from deal_invites where id = $1 on conflict do nothing", [made.value.invite_id]);
    clock = new Date(clock.getTime() + (INVITE_RESEND_COOLDOWN_MINUTES + 1) * 60_000);
    const resent = await service().resendInvite(USER_A, OFFER_2, made.value.invite_id, "req");
    expect(resent.ok).toBe(false);
    await service().revokeInvite(USER_A, OFFER_2, made.value.invite_id, "req");
  });

  it("an open invite shows the founder, the planned deliverables with due days, usage rights and payment schedule", async () => {
    await owner.client.query("update users set name = 'Fay Founder' where id = $1", [USER_A]);
    const created = await service().createInvite(USER_A, OFFER_2, input("preview@example.com"), "req");
    if (!created.ok) throw new Error(created.message);
    const made = { id: created.value.invite_id, token: lastToken };
    const view = await service().viewInvite(made.token);
    if (!view.ok || view.value.state !== "open") throw new Error("expected an open view");
    const total = Number((await owner.client.query("select terms_snapshot->>'deliverablesTotal' as n from deal_invites where id = $1", [made.id])).rows[0].n);
    expect(view.value.founder_name).toBe("Fay Founder");
    expect(view.value.deliverables).toHaveLength(total);
    expect(view.value.deliverables.map((d) => d.due_in_days)).toEqual(Array.from({ length: total }, (_, i) => (i + 1) * DELIVERABLE_SPACING_DAYS));
    expect(view.value.deliverables[0]).toMatchObject({ seq: 1, title: "Deliverable 1" });
    expect(view.value).toHaveProperty("usage_rights");
    expect(view.value.payment_schedule).toBe("on_completion");
    await service().revokeInvite(USER_A, OFFER_2, made.id, "req");
  });

  it("an accepted invite points to the deal, for the creator who accepted it and nobody else", async () => {
    const made = await service().createInvite(USER_A, OFFER_2, input("bea@example.com"), "req");
    if (!made.ok) throw new Error(made.message);
    const token = lastToken;
    const accepted = await service().acceptInvite(USER_B, token, accept, "req");
    if (!accepted.ok) throw new Error(accepted.message);

    const mine = await service().viewInvite(token, USER_B);
    expect(mine.ok && mine.value).toMatchObject({ state: "accepted", accepted_deal_id: accepted.value.deal_id });
    for (const viewer of [USER_C, USER_A, null]) {
      const other = await service().viewInvite(token, viewer);
      expect(!other.ok && other.code).toBe("not_found");
    }
    const listed = await service().listInvites(USER_A, OFFER_2);
    if (!listed.ok) throw new Error(listed.message);
    expect(listed.value.items.find((item) => item.invite_id === made.value.invite_id)).toMatchObject({ status: "accepted", accepted_deal_id: accepted.value.deal_id });
  });
});

describe("terms that pay on a metric with no verified source (founder ruling 8 Dec 2026, OQ-S4)", () => {
  const BLOCK_OFFER = "55555555-5555-4555-8555-555555555570";
  const ladderTerms = { currency: "USD", deliverablesTotal: 5, baseCents: 50000, totalCapCents: 100000, bonus: { capCents: 50000, customers: { tiers: [{ threshold: 5, amountCents: 5000 }] } } };
  const dealCount = async () => (await owner.client.query("select count(*)::int n from deals")).rows[0].n as number;

  beforeAll(async () => {
    await owner.db.insert(offers).values(makeOfferRow({ id: BLOCK_OFFER, slug: "ladder-abcd", status: "live", slotsTotal: 5, terms: ladderTerms, commercialSource: "stripe" }));
  });

  it("createInvite refuses a customers ladder: 422, the stable rule, no invite row, nothing queued", async () => {
    const before = (await owner.client.query("select count(*)::int n from deal_invites where offer_id = $1", [BLOCK_OFFER])).rows[0].n;
    const result = await service().createInvite(USER_A, BLOCK_OFFER, input("cy@example.com"), "req");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("validation_error");
    expect(result.details).toEqual([{ field: "terms.bonus.customers", rule: "unverified_metric_source", message: expect.stringContaining("customers") }]);
    expect((await owner.client.query("select count(*)::int n from deal_invites where offer_id = $1", [BLOCK_OFFER])).rows[0].n).toBe(before);
  });

  it("acceptInvite refuses a snapshot that pays on customers: no deal, no creator profile, no slot taken", async () => {
    const made = await invite("cy@example.com");
    const token = lastToken;
    await owner.client.query("update deal_invites set terms_snapshot = $1::jsonb where id = $2", [JSON.stringify(ladderTerms), made.id]);
    const dealsBefore = await dealCount();
    const creatorsBefore = (await owner.client.query("select count(*)::int n from creators")).rows[0].n;
    const slotsBefore = (await owner.client.query("select slots_filled from offers where id=$1", [OFFER])).rows[0].slots_filled;

    const result = await service().acceptInvite(USER_C, token, accept, "req");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("validation_error");
    expect(result.details).toEqual([expect.objectContaining({ rule: "unverified_metric_source" })]);
    expect(await dealCount()).toBe(dealsBefore);
    expect((await owner.client.query("select slots_filled from offers where id=$1", [OFFER])).rows[0].slots_filled).toBe(slotsBefore);
    expect((await owner.client.query("select count(*)::int n from creators")).rows[0].n).toBe(creatorsBefore);
    expect((await owner.client.query("select status from deal_invites where id = $1", [made.id])).rows[0].status).toBe("pending");
  });

  it("a deal already accepted is not affected: the replay still returns it", async () => {
    const made = await invite("bea@example.com");
    const token = lastToken;
    const first = await service().acceptInvite(USER_B, token, accept, "req");
    if (!first.ok) throw new Error(first.message);
    await owner.client.query("update deal_invites set terms_snapshot = $1::jsonb where id = $2", [JSON.stringify(ladderTerms), made.id]);
    const replay = await service().acceptInvite(USER_B, token, accept, "req");
    expect(replay.ok && replay.value).toEqual({ deal_id: first.value.deal_id, created: false });
  });
});
