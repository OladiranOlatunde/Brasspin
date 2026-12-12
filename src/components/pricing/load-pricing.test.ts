import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const session = vi.fn();
vi.mock("@/auth", () => ({ getSession: () => session() }));
const seatsRun = vi.fn();
const passRun = vi.fn();
vi.mock("@/server/passes/runtime", () => ({
  withSeatHandlers: (run: (handlers: unknown) => Promise<Response>) => seatsRun(run),
  withPassHandlers: (run: (handlers: unknown) => Promise<Response>) => passRun(run),
}));

import { loadActivePass, loadSeats } from "./load-pricing";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

beforeEach(() => {
  vi.resetAllMocks();
});

describe("loadSeats (GET /api/v1/passes/seats)", () => {
  it("reads the server's count", async () => {
    seatsRun.mockResolvedValue(ok({ seats_total: 20, seats_left: 17 }));
    expect(await loadSeats()).toEqual({ total: 20, left: 17 });
  });

  it("says unknown, not zero, when the server cannot answer or answers wrongly", async () => {
    seatsRun.mockResolvedValue(new Response("{}", { status: 500 }));
    expect(await loadSeats()).toBeNull();
    seatsRun.mockResolvedValue(ok({ seats_total: "20", seats_left: -1 }));
    expect(await loadSeats()).toBeNull();
    seatsRun.mockRejectedValue(new Error("db down"));
    expect(await loadSeats()).toBeNull();
  });
});

describe("loadActivePass (GET /api/v1/passes)", () => {
  it("asks nothing of the server for a visitor with no session", async () => {
    session.mockResolvedValue(null);
    expect(await loadActivePass()).toBeNull();
    expect(passRun).not.toHaveBeenCalled();
  });

  it("returns the active pass only, with the end date as a day", async () => {
    session.mockResolvedValue({ user: { id: "u1" } });
    passRun.mockResolvedValue(ok({ items: [
      { kind: "campaign", status: "pending_payment", deal_limit: 5, ends_at: null },
      { kind: "founding_annual", status: "active", deal_limit: 10, ends_at: "2027-12-07T09:00:00.000Z" },
    ] }));
    expect(await loadActivePass()).toEqual({ kind: "founding_annual", dealLimit: 10, endsOn: "2027-12-07" });
  });

  it("returns nothing when no pass is active, or the reply is wrong", async () => {
    session.mockResolvedValue({ user: { id: "u1" } });
    passRun.mockResolvedValue(ok({ items: [{ kind: "campaign", status: "ended", deal_limit: 5, ends_at: null }] }));
    expect(await loadActivePass()).toBeNull();
    passRun.mockResolvedValue(ok({ items: "nope" }));
    expect(await loadActivePass()).toBeNull();
  });
});
