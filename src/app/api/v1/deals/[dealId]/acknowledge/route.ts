import { withAcknowledgementHandlers } from "@/server/acknowledgement/runtime";

export const dynamic = "force-dynamic";

// POST /deals/{id}/acknowledge: the creator answers a payment the founder marked as sent (PRD 10.5.3).
export async function POST(request: Request, context: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await context.params;
  return withAcknowledgementHandlers((handlers) => handlers.acknowledge(request, dealId));
}
