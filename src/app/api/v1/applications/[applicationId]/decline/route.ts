import { withApplicationHandlers } from "@/server/applications/runtime";

export const dynamic = "force-dynamic";

// PRD 10.6.2: POST /applications/{id}/decline
export async function POST(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const { applicationId } = await context.params;
  return withApplicationHandlers((handlers) => handlers.decline(request, applicationId));
}
