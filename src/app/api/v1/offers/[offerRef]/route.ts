import { withOfferHandlers } from "@/server/offers/runtime";

export const dynamic = "force-dynamic";

// PRD 10.6.2: GET /offers/{slug}. The same path position is `{id}` for the POST routes
// below it, and Next requires one segment name there, so it is called offerRef.
export async function GET(request: Request, context: { params: Promise<{ offerRef: string }> }) {
  const { offerRef } = await context.params;
  return withOfferHandlers((handlers) => handlers.read(request, offerRef));
}
