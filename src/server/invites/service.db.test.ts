import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { INVITE_MAX_PENDING_PER_OFFER, INVITE_TTL_DAYS } from "@/config/constants";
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

  it("concurrent creates cannot exceed the cap", async () => {
    await owner.client.query("update deal_invites set status='revoked' where status='pending'");
    const results = await Promise.all(Array.from({ length: 14 }, (_, i) => service(racers[i % 4]).createInvite(USER_A, OFFER, input(`race${i}@example.com`), "req")));
    expect(results.filter((r) => r.ok).length).toBeLessThanOrEqual(INVITE_MAX_PENDING_PER_OFFER);
    const pending = await owner.client.query("select count(*)::int n from deal_invites where offer_id=$1 and status='pending'", [OFFER]);
    expect(pending.rows[0].n).toBeLessThanOrEqual(INVITE_MAX_PENDING_PER_OFFER);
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
