import { runTry } from "@/server/tracking/runtime";

// A route handler, not a page: it must answer with a bare 302 and no cookies, and it must not
// wait for the click to be written (PRD 10.8.1, p95 <= 150 ms).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  return runTry((handlers) => handlers.entry(request, code));
}
