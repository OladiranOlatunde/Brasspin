import { withOfferHandlers } from "@/server/offers/runtime";

export const dynamic = "force-dynamic";

// PRD 10.6.2: POST /offers/{id}/publish. Here offerRef is the offer's id.
export async function POST(request: Request, context: { params: Promise<{ offerRef: string }> }) {
  const { offerRef } = await context.params;
  return withOfferHandlers((handlers) => handlers.publish(request, offerRef));
}
