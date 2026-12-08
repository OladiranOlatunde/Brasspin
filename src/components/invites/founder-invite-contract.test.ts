import { describe, expect, it } from "vitest";
import { founderViewFrom, inviteFrom, invitesFrom, offerFrom } from "./founder-invite-contract";

const offer = (over: Record<string, unknown> = {}) => ({
  id: "11111111-1111-4111-8111-111111111111",
  slug: "northwind-launch",
  status: "live",
  title: "One launch video",
  deliverable_type: "sponsored_distribution",
  usage_rights: { organic_repost: true, paid_ads_days: 30, spark_code: false, cross_post: false, collab_post: false },
  terms: { currency: "USD", deliverablesTotal: 2, baseCents: 35000, totalCapCents: 50000, bonus: { capCents: 15000 } },
  slots_total: 3,
  slots_filled: 1,
  startup: { name: "Northwind Notes" },
  ...over,
});
const inv = (over: Record<string, unknown> = {}) => ({
  invite_id: "22222222-2222-4222-8222-222222222222",
  status: "pending",
  invitee_email: "dana@example.com",
  expires_at: "2026-12-14T09:00:00.000Z",
  send_count: 1,
  max_sends: 3,
  created_at: "2026-12-07T09:00:00.000Z",
  delivery_state: "pending",
  accepted_deal_id: null,
  ...over,
});
const ok = (body: unknown) => ({ status: 200, body });

describe("inviteFrom (InviteView)", () => {
  it("maps every field, including the delivery state and the accepted deal", () => {
    expect(inviteFrom(inv({ status: "accepted", delivery_state: "sent", accepted_deal_id: "d1" }), null)).toMatchObject({
      inviteId: "22222222-2222-4222-8222-222222222222",
      status: "accepted",
      inviteeEmail: "dana@example.com",
      sendCount: 1,
      maxSends: 3,
      delivery: "sent",
      dealId: "d1",
      link: null,
    });
  });

  it("the private link comes only from private_link_path, made absolute with the page's own origin", () => {
    expect(inviteFrom(inv({ private_link_path: "/invite/tok_en" }), "https://app.example.com")?.link).toBe("https://app.example.com/invite/tok_en");
    expect(inviteFrom(inv(), "https://app.example.com")?.link).toBeNull();
  });

  it("the list never carries a link, even if a path were present", () => {
    const list = invitesFrom({ items: [inv({ private_link_path: "/invite/leak" })] });
    expect(list?.[0]?.link).toBeNull();
  });

  it("a reply that does not fit is null, not a guess", () => {
    for (const body of [null, {}, inv({ status: "later" }), inv({ delivery_state: "read" }), inv({ send_count: "1" })]) expect(inviteFrom(body, null)).toBeNull();
    expect(invitesFrom({ items: "nope" })).toBeNull();
  });
});

describe("offerFrom (the owner's offer)", () => {
  it("maps the terms, rights and counts", () => {
    const mapped = offerFrom(offer());
    expect(mapped?.offerId).toBe("11111111-1111-4111-8111-111111111111");
    expect(mapped?.summary).toMatchObject({
      offerTitle: "One launch video",
      startupName: "Northwind Notes",
      deliverablesTotal: 2,
      deliverableType: "sponsored_distribution",
      rights: { organicRepost: true, paidAdsDays: 30, sparkCode: false },
    });
    expect(mapped?.summary.terms.baseCents).toBe(35000);
    expect(mapped).toMatchObject({ live: true, full: false });
  });

  it("knows a full or not-live offer", () => {
    expect(offerFrom(offer({ slots_filled: 3 }))?.full).toBe(true);
    expect(offerFrom(offer({ slots_total: null }))?.full).toBe(true);
    expect(offerFrom(offer({ status: "draft" }))?.live).toBe(false);
  });

  it("an offer whose terms do not fit is null; missing rights read as none", () => {
    expect(offerFrom(offer({ terms: { currency: "EUR" } }))).toBeNull();
    expect(offerFrom(offer({ usage_rights: null }))?.summary.rights).toEqual({ organicRepost: false, paidAdsDays: 0, sparkCode: false, crossPost: false, collabPost: false });
  });
});

describe("founderViewFrom: the screen from the two reads", () => {
  it("live with a spot open: the form, the terms and the real invites", () => {
    const view = founderViewFrom(ok(offer()), ok({ items: [inv(), inv({ invite_id: "33333333-3333-4333-8333-333333333333", status: "revoked" })] }));
    expect(view).toMatchObject({ state: "ready", capacity: "available" });
    expect(view.state === "ready" && view.invites).toHaveLength(2);
  });

  it("401, 403 and 404 are one answer: you can't invite for this offer", () => {
    for (const status of [401, 403, 404]) expect(founderViewFrom({ status, body: null }, null)).toEqual({ state: "denied" });
    expect(founderViewFrom(ok(offer()), { status: 404, body: null })).toEqual({ state: "denied" });
  });

  it("a draft, paused or full offer is 'not live', and the invites are not asked for", () => {
    expect(founderViewFrom(ok(offer({ status: "draft" })), null)).toEqual({ state: "not_live" });
    expect(founderViewFrom(ok(offer({ slots_filled: 3 })), null)).toEqual({ state: "not_live" });
  });

  it("a busy or failing server, or a reply that does not fit, is 'could not load'", () => {
    for (const status of [429, 500, 502]) expect(founderViewFrom({ status, body: null }, null)).toEqual({ state: "load_failed" });
    expect(founderViewFrom(ok({ nope: 1 }), null)).toEqual({ state: "load_failed" });
    expect(founderViewFrom(ok(offer()), { status: 500, body: null })).toEqual({ state: "load_failed" });
    expect(founderViewFrom(ok(offer()), ok({ items: [{ bad: true }] }))).toEqual({ state: "load_failed" });
  });
});
