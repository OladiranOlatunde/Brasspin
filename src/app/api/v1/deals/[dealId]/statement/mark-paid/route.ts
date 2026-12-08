import { withPaymentHandlers } from "@/server/payments/runtime";

export const dynamic = "force-dynamic";

// POST /deals/{id}/statement/mark-paid: the founder marks the statement paid (US-11, PRD 10.6.4).
export async function POST(request: Request, context: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await context.params;
  return withPaymentHandlers((handlers) => handlers.markPaid(request, dealId));
}
