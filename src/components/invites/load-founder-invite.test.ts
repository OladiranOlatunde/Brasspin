import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const session = vi.fn();
vi.mock("@/auth", () => ({ getSession: () => session() }));
const read = vi.fn();
const list = vi.fn();
vi.mock("@/server/offers/runtime", () => ({ withOfferHandlers: (run: (handlers: unknown) => Promise<Response>) => run({ read }) }));
vi.mock("@/server/invites/runtime", () => ({ withInviteHandlers: (run: (handlers: unknown) => Promise<Response>) => run({ list }) }));

import { loadFounderInvite } from "./load-founder-invite";

const OFFER = "11111111-1111-4111-8111-111111111111";
const offer = (over: Record<string, unknown> = {}) => ({
  id: OFFER,
  status: "live",
  title: "One launch video",
  deliverable_type: "sponsored_distribution",
  usage_rights: null,
  terms: { currency: "USD", deliverablesTotal: 1, baseCents: 100, totalCapCents: 100, bonus: { capCents: 0 } },
  slots_total: 2,
  slots_filled: 0,
  startup: { name: "Northwind Notes" },
  ...over,
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.resetAllMocks();
});

describe("loadFounderInvite", () => {
  it("no session: sign in, and the server is not asked", async () => {
    session.mockResolvedValue(null);
    expect(await loadFounderInvite("northwind-launch")).toEqual({ kind: "signin" });
    expect(read).not.toHaveBeenCalled();
  });

  it("reads the offer by slug, then its invites by id, through the server's handlers", async () => {
    session.mockResolvedValue({ user: { id: "u1" } });
    read.mockImplementation(async () => json(offer()));
    list.mockImplementation(async () => json({ items: [] }));
    const loaded = await loadFounderInvite("northwind-launch");
    expect(loaded).toMatchObject({ kind: "page", offerId: OFFER, view: { state: "ready", invites: [] } });
    expect((read.mock.calls[0] as [Request, string])[1]).toBe("northwind-launch");
    expect((list.mock.calls[0] as [Request, string])[1]).toBe(OFFER);
  });

  it("a draft offer is 'not live' and its invites are never asked for", async () => {
    session.mockResolvedValue({ user: { id: "u1" } });
    read.mockImplementation(async () => json(offer({ status: "draft" })));
    expect(await loadFounderInvite("x")).toMatchObject({ view: { state: "not_live" } });
    expect(list).not.toHaveBeenCalled();
  });

  it("someone else's offer (404) is 'denied', with no invites read", async () => {
    session.mockResolvedValue({ user: { id: "u1" } });
    read.mockImplementation(async () => json({ error: { code: "not_found" } }, 404));
    expect(await loadFounderInvite("x")).toEqual({ kind: "page", view: { state: "denied" }, offerId: null });
    expect(list).not.toHaveBeenCalled();
  });

  it("a throwing server is 'could not load'", async () => {
    session.mockResolvedValue({ user: { id: "u1" } });
    read.mockRejectedValue(new Error("db down"));
    expect(await loadFounderInvite("x")).toEqual({ kind: "page", view: { state: "load_failed" }, offerId: null });
  });
});
