import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createDrizzleDealRepository } from "@/server/deals/repository.drizzle";
import { createDealService } from "@/server/deals/service";
import { freezeTerms } from "@/server/domain/terms-hash";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import { createInviteService } from "@/server/invites/service";
import { newInviteToken } from "@/server/invites/token";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService } from "@/server/passes/service";

// B-1 (Codex finding on #124, OQ-49): mandatory cross-tenant tests, whatever is decided about row-level security
// (ADR-042, proposed). Founder A must not read or change founder B's invitations, passes or deals through the
// services the routes call. Real Postgres, as bp_app. These test the application-layer checks that exist today;
// they do not claim database-level isolation (there is none: no table has RLS).

const USER_B = "bbbbbbbb-0000-4000-8000-000000000001";
const STARTUP_B = "cccccccc-0000-4000-8000-000000000001";
const OFFER_B = "dddddddd-0000-4000-8000-000000000001";
const OFFER_A = "dddddddd-0000-4000-8000-000000000002";
const CREATOR_USER = "eeeeeeee-0000-4000-8000-000000000001";
const CREATOR = "ffffffff-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-04T12:00:00.000Z");
const SECRET = "z".repeat(40);

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const newId = () => `99999999-9999-4999-8999-${String(++n).padStart(12, "0")}`;

const invites = () =>
  createInviteService({ repo: createDrizzleInviteRepository(app.db), now: () => NOW, newId, newToken: newInviteToken, hashSecret: SECRET, randomSuffix: () => "abcd" });
const passes = () =>
  createPassService({
    repo: createDrizzlePassRepository(app.db),
    checkout: { create: async () => ({ checkoutId: `co_${++n}`, url: "https://pay.example.com/x" }) },
    products: { campaign: "prod_c", founding: "prod_f" },
    appOrigin: "https://app.example.com",
    now: () => NOW,
    newId,
  });
const deals = () => createDealService({ repo: createDrizzleDealRepository(app.db), now: () => NOW, newId, randomSuffix: () => "abcd" });

let dealOfB = "";
let inviteOfB = "";
let passOfB = "";

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: USER_A, email: "a@example.com" },
    { id: USER_B, email: "b@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
  ]);
  await owner.db.insert(startups).values([makeStartup(), makeStartup({ id: STARTUP_B, ownerUserId: USER_B, slug: "bravo", name: "Bravo" })]);
  await owner.db.insert(offers).values([
    makeOfferRow({ id: OFFER_A, slug: "a-offer-abcd", status: "live", slotsTotal: 3 }),
    makeOfferRow({ id: OFFER_B, startupId: STARTUP_B, slug: "b-offer-abcd", status: "live", slotsTotal: 3 }),
  ]);
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);

  const made = await invites().createInvite(USER_B, OFFER_B, { email: "invitee@example.com", note: null, promo_code: null }, "req");
  if (!made.ok) throw new Error(made.message);
  inviteOfB = made.value.invite_id;

  const checkout = await passes().startCheckout(USER_B, "campaign", "req");
  if (!checkout.ok) throw new Error(checkout.message);
  passOfB = checkout.value.pass.pass_id;

  const frozen = freezeTerms(makeOfferRow().terms as never);
  const application = newId();
  dealOfB = newId();
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [application, OFFER_B, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, canon_version, measurement_days, attribution_days, link_mode, confirm_by)
     values ($1, $2, $3, $4, $5, 'awaiting_confirmation', $6::jsonb, $7, $8, 14, 14, 'wrapper', $9)`,
    [dealOfB, OFFER_B, application, STARTUP_B, CREATOR, JSON.stringify(frozen.snapshot), frozen.hash, frozen.canonVersion, new Date(NOW.getTime() + 72 * 3_600_000)],
  );
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

const row = async (sql: string, params: unknown[]) => (await owner.client.query(sql, params)).rows[0];

describe("founder A against founder B's invitations", () => {
  it("cannot list, create on, resend or revoke them, and nothing of B's changes", async () => {
    const before = await row("select status, send_count, token_hash from deal_invites where id = $1", [inviteOfB]);
    const answers = [
      await invites().listInvites(USER_A, OFFER_B),
      await invites().createInvite(USER_A, OFFER_B, { email: "x@example.com", note: null, promo_code: null }, "req"),
      await invites().resendInvite(USER_A, OFFER_B, inviteOfB, "req"),
      await invites().revokeInvite(USER_A, OFFER_B, inviteOfB, "req"),
      // B's invite id under A's own offer is no better
      await invites().revokeInvite(USER_A, OFFER_A, inviteOfB, "req"),
    ];
    for (const answer of answers) expect(!answer.ok && answer.code).toBe("not_found");
    expect(await row("select status, send_count, token_hash from deal_invites where id = $1", [inviteOfB])).toEqual(before);
    expect((await owner.client.query("select count(*)::int n from deal_invites where offer_id = $1", [OFFER_B])).rows[0].n).toBe(1);
  });

  it("A's own list never contains B's invitation", async () => {
    const listed = await invites().listInvites(USER_A, OFFER_A);
    expect(listed.ok && listed.value.items.some((item) => item.invite_id === inviteOfB)).toBe(false);
  });
});

describe("founder A against founder B's passes", () => {
  it("cannot read B's pass, and B's pass is not in A's list", async () => {
    const read = await passes().getPass(USER_A, passOfB);
    expect(!read.ok && read.code).toBe("not_found");
    const listed = await passes().listPasses(USER_A);
    expect(listed.ok && listed.value.items.some((item) => item.pass_id === passOfB)).toBe(false);
    const mine = await passes().getPass(USER_B, passOfB);
    expect(mine.ok).toBe(true);
  });
});

describe("founder A against founder B's deals", () => {
  it("cannot confirm or read B's deal, and the deal is unchanged", async () => {
    const answer = await deals().confirmTerms(USER_A, dealOfB, "req");
    expect(!answer.ok && answer.code).toBe("not_found");
    const stored = await row("select status, confirmed_at from deals where id = $1", [dealOfB]);
    expect(stored).toEqual({ status: "awaiting_confirmation", confirmed_at: null });
  });

  it("the founder who owns the deal still cannot confirm it for the creator", async () => {
    const answer = await deals().confirmTerms(USER_B, dealOfB, "req");
    expect(!answer.ok && answer.code).toBe("forbidden");
  });
});
