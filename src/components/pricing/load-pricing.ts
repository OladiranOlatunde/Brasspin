import "server-only";
import { z } from "zod";
import { getSession } from "@/auth";
import { withPassHandlers, withSeatHandlers } from "@/server/passes/runtime";
import type { PassKind } from "./pricing-types";

// What /pricing reads from the server, through Backend's own handlers (so the answers are the API's, with its limits and
// shapes), checked before use. Anything that cannot be read is "unknown", never a guess: no seat count is invented.
const seatsSchema = z.object({ seats_total: z.number().int().nonnegative(), seats_left: z.number().int().nonnegative() });

export type Seats = { total: number; left: number };

async function json(response: Response): Promise<unknown> {
  if (!response.ok) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// GET /api/v1/passes/seats: public, no personal data.
export async function loadSeats(): Promise<Seats | null> {
  try {
    const parsed = seatsSchema.safeParse(await json(await withSeatHandlers((handlers) => handlers.seats())));
    return parsed.success ? { total: parsed.data.seats_total, left: parsed.data.seats_left } : null;
  } catch {
    return null;
  }
}

const passSchema = z.object({
  kind: z.enum(["campaign", "founding_annual"]),
  status: z.string(),
  deal_limit: z.number().int().nullable(),
  ends_at: z.string().nullable(),
});
const listSchema = z.object({ items: z.array(passSchema) });

export type OwnedPass = { kind: PassKind; dealLimit: number | null; endsOn: string | null };

// GET /api/v1/passes: the signed-in founder's own passes. Anyone else gets nothing.
export async function loadActivePass(): Promise<OwnedPass | null> {
  try {
    if (!(await getSession())?.user?.id) return null;
    const request = new Request("http://internal.invalid/api/v1/passes");
    const parsed = listSchema.safeParse(await json(await withPassHandlers((handlers) => handlers.list(request), { checkout: false })));
    if (!parsed.success) return null;
    const active = parsed.data.items.find((item) => item.status === "active");
    return active ? { kind: active.kind, dealLimit: active.deal_limit, endsOn: active.ends_at ? active.ends_at.slice(0, 10) : null } : null;
  } catch {
    return null;
  }
}
