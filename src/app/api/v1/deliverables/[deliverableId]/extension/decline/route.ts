import { withDeliverableHandlers } from "@/server/deliverables/runtime";

export const dynamic = "force-dynamic";

// PRD F-45: the founder declines it: POST /deliverables/{id}/extension/decline
export async function POST(request: Request, context: { params: Promise<{ deliverableId: string }> }) {
  const { deliverableId } = await context.params;
  return withDeliverableHandlers((handlers) => handlers.declineExtension(request, deliverableId));
}
