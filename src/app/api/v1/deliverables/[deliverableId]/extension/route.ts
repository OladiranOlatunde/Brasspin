import { withDeliverableHandlers } from "@/server/deliverables/runtime";

export const dynamic = "force-dynamic";

// PRD F-45: the creator asks for more time: POST /deliverables/{id}/extension
export async function POST(request: Request, context: { params: Promise<{ deliverableId: string }> }) {
  const { deliverableId } = await context.params;
  return withDeliverableHandlers((handlers) => handlers.requestExtension(request, deliverableId));
}
