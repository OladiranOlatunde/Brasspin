import { withPassHandlers } from "@/server/passes/runtime";

export const dynamic = "force-dynamic";

// ADR-035: one pass, for the checkout-return poll.
export async function GET(request: Request, context: { params: Promise<{ passId: string }> }) {
  const { passId } = await context.params;
  return withPassHandlers((handlers) => handlers.get(request, passId), { checkout: false });
}
