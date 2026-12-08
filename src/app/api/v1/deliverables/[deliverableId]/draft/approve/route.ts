import { withDeliverableHandlers } from "@/server/deliverables/runtime";

export const dynamic = "force-dynamic";

// PRD 10.6.2, 10.6.3: POST /deliverables/{id}/draft/approve
export async function POST(request: Request, context: { params: Promise<{ deliverableId: string }> }) {
  const { deliverableId } = await context.params;
  return withDeliverableHandlers((handlers) => handlers.approveDraft(request, deliverableId));
}
