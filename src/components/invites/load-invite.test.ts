import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const session = vi.fn();
vi.mock("@/auth", () => ({ getSession: () => session() }));
const incoming = new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1", cookie: "secret=1" });
vi.mock("next/headers", () => ({ headers: async () => incoming }));
const view = vi.fn();
vi.mock("@/server/invites/runtime", () => ({ withInviteHandlers: (run: (handlers: unknown) => Promise<Response>) => run({ view }) }));

import { loadInvite } from "./load-invite";

const open = {
  state: "open", startup_name: "Northwind Notes", founder_name: null, deliverables: [{ seq: 1, title: "Deliverable 1", due_in_days: 14 }],
  usage_rights: null, payment_schedule: "batch", offer_title: null, founder_note: null, terms_hash: "h",
  terms: { currency: "USD", deliverablesTotal: 1, baseCents: 100, totalCapCents: 100, bonus: { capCents: 0 } },
  expires_at: "2026-12-14T09:00:00.000Z", invited_address: "j***@example.com", open: true,
};
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.resetAllMocks();
});

describe("loadInvite", () => {
  it("asks the server's view handler with the client address (for its limit) and no cookie, and shows the terms", async () => {
    session.mockResolvedValue(null);
    view.mockImplementation(async () => ok(open));
    expect(await loadInvite("tok")).toMatchObject({ state: "valid", session: "signed_out" });
    const [request, token] = view.mock.calls[0] as [Request, string];
    expect(token).toBe("tok");
    expect(request.headers.get("x-forwarded-for")).toBe("203.0.113.9, 10.0.0.1");
    expect(request.headers.get("cookie")).toBeNull();
  });

  it("compares the masked session address to the invited one", async () => {
    view.mockImplementation(async () => ok(open));
    session.mockResolvedValue({ user: { id: "u1", email: "jane@example.com" } });
    expect(await loadInvite("tok")).toMatchObject({ session: "signed_in" });
    session.mockResolvedValue({ user: { id: "u1", email: "kim@example.com" } });
    expect(await loadInvite("tok")).toMatchObject({ session: "wrong_account" });
  });

  it("shows the one closed screen for a 404, and 'could not load' when the call itself throws", async () => {
    session.mockResolvedValue(null);
    view.mockImplementation(async () => ok({ error: { code: "not_found" } }, 404));
    expect(await loadInvite("tok")).toEqual({ state: "closed" });
    view.mockRejectedValue(new Error("db down"));
    expect(await loadInvite("tok")).toEqual({ state: "load_failed" });
  });
});
