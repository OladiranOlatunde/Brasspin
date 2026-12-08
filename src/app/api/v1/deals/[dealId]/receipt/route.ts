import { withReceiptHandlers } from "@/server/receipts/runtime";

export const dynamic = "force-dynamic";

// GET /deals/{id}/receipt: the deal's two parties read its receipt (PRD 10.5.3, US-12).
export async function GET(request: Request, context: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await context.params;
  return withReceiptHandlers((handlers) => handlers.get(request, dealId));
}
