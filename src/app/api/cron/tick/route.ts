import { withTickHandler } from "@/server/tick/runtime";

export const dynamic = "force-dynamic";
// The tick has a 55-second budget (PRD 10.11).
export const maxDuration = 60;

// POST /api/cron/tick: the scheduled jobs, authenticated by a bearer secret (PRD 10.11).
export async function POST(request: Request) {
  return withTickHandler((handler) => handler.tick(request));
}
