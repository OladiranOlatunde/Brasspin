import { withDealHandlers } from "@/server/deals/runtime";

export const dynamic = "force-dynamic";

// POST /deals/{id}/confirm: the creator confirms the frozen terms (US-05, F-47, ADR-018, ADR-023).
export async function POST(request: Request, context: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await context.params;
  return withDealHandlers((handlers) => handlers.confirm(request, dealId));
}
