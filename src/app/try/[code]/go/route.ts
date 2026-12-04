import { runTry } from "@/server/tracking/runtime";

// The outbound hop of the link page's primary button (PRD 7.4.4): counts one outbound click,
// then 302 to the founder's URL.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  return runTry((handlers) => handlers.go(request, code));
}
