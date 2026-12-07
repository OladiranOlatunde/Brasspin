import { withPassHandlers } from "@/server/passes/runtime";

export const dynamic = "force-dynamic";

// ADR-035: buy a pass (POST) and list the founder's passes (GET).
export async function POST(request: Request) {
  return withPassHandlers((handlers) => handlers.create(request), { checkout: true });
}

export async function GET(request: Request) {
  return withPassHandlers((handlers) => handlers.list(request), { checkout: false });
}
