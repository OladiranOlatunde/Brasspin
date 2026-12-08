import { describe, expect, it } from "vitest";
import { acceptViewFrom, dealHref, previewFrom, sessionFor } from "./invite-contract";

const open = (over: Record<string, unknown> = {}) => ({
  state: "open",
  startup_name: "Northwind Notes",
  founder_name: "Sam Rivera",
  deliverables: [{ seq: 1, title: "Deliverable 1", due_in_days: 14 }],
  usage_rights: { organic_repost: true, paid_ads_days: 0, spark_code: false, cross_post: false, collab_post: false },
  payment_schedule: "on_completion",
  offer_title: "One launch video",
  founder_note: null,
  terms_hash: "abc",
  terms: { currency: "USD", deliverablesTotal: 1, baseCents: 35000, totalCapCents: 50000, bonus: { capCents: 15000 } },
  expires_at: "2026-12-14T09:00:00.000Z",
  invited_address: "j***@example.com",
  open: true,
  ...over,
});
const signedOut = { signedIn: false, maskedSessionEmail: null };

describe("acceptViewFrom (GET /api/v1/invites/{token})", () => {
  it("an open invitation becomes the terms, with the contract's fields mapped", () => {
    const view = acceptViewFrom(200, open(), signedOut);
    expect(view).toMatchObject({ state: "valid", session: "signed_out" });
    if (view.state !== "valid") throw new Error("expected valid");
    expect(view.preview).toMatchObject({
      founderName: "Sam Rivera",
      startupName: "Northwind Notes",
      deliverables: [{ seq: 1, title: "Deliverable 1", dueInDays: 14 }],
      rights: { organicRepost: true, paidAdsDays: 0 },
      payment: "on_completion",
      invitedAddress: "j***@example.com",
    });
    expect(view.preview.terms.baseCents).toBe(35000);
  });

  it("unknown, expired, revoked and used tokens are one answer: the server's 404 shows the closed screen", () => {
    const notFound = { error: { code: "not_found", message: "This invitation is no longer open." } };
    expect(acceptViewFrom(404, notFound, signedOut)).toEqual({ state: "closed" });
    expect(acceptViewFrom(404, notFound, { signedIn: true, maskedSessionEmail: "x***@example.com" })).toEqual({ state: "closed" });
  });

  it("a busy or failing server is 'could not load', never 'closed'", () => {
    for (const status of [429, 500, 502]) expect(acceptViewFrom(status, null, signedOut)).toEqual({ state: "load_failed" });
  });

  it("a reply that does not fit the contract is 'could not load', and invents no terms", () => {
    for (const body of [null, {}, open({ terms: { currency: "EUR" } }), open({ deliverables: [] }), open({ payment_schedule: "later" }), open({ startup_name: 5 })]) {
      expect(acceptViewFrom(200, body, signedOut)).toEqual({ state: "load_failed" });
    }
  });

  it("an offer that cannot take another creator shows 'unavailable' with the terms", () => {
    expect(acceptViewFrom(200, open({ open: false }), signedOut)).toMatchObject({ state: "unavailable" });
  });

  it("a creator who already accepted gets the pointer to their deal", () => {
    expect(acceptViewFrom(200, { state: "accepted", startup_name: "x", offer_title: null, accepted_deal_id: "d 1" }, signedOut)).toEqual({ state: "already_accepted", dealHref: "/creator/deals/d%201" });
  });

  it("missing usage rights read as none", () => {
    const view = previewFrom(open({ usage_rights: null }));
    expect(view?.rights).toEqual({ organicRepost: false, paidAdsDays: 0, sparkCode: false, crossPost: false, collabPost: false });
  });
});

describe("sessionFor", () => {
  const invited = "j***@example.com";
  it("no session is signed out", () => expect(sessionFor({ signedIn: false, maskedSessionEmail: null, invitedAddress: invited })).toBe("signed_out"));
  it("the same masked address is signed in", () => expect(sessionFor({ signedIn: true, maskedSessionEmail: invited, invitedAddress: invited })).toBe("signed_in"));
  it("another address is the wrong account", () => expect(sessionFor({ signedIn: true, maskedSessionEmail: "k***@example.com", invitedAddress: invited })).toBe("wrong_account"));
  it("with nothing to compare, the server decides on Accept", () => expect(sessionFor({ signedIn: true, maskedSessionEmail: null, invitedAddress: invited })).toBe("signed_in"));
});

describe("dealHref", () => {
  it("encodes the id", () => expect(dealHref("a/b")).toBe("/creator/deals/a%2Fb"));
});
