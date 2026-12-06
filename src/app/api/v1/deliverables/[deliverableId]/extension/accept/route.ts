import { withDeliverableHandlers } from "@/server/deliverables/runtime";

export const dynamic = "force-dynamic";

// PRD F-45: the founder grants it: POST /deliverables/{id}/extension/accept
export async function POST(request: Request, context: { params: Promise<{ deliverableId: string }> }) {
  const { deliverableId } = await context.params;
  return withDeliverableHandlers((handlers) => handlers.acceptExtension(request, deliverableId));
}
