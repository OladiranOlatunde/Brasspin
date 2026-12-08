import { withStatementReadHandlers } from "@/server/statement-read/runtime";

export const dynamic = "force-dynamic";

// GET /deals/{id}/statement: the statement history for the deal's two parties (PRD 10.6.2). An empty
// `versions` list, with 200, until the first statement is issued.
export async function GET(request: Request, context: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await context.params;
  return withStatementReadHandlers((handlers) => handlers.get(request, dealId));
}
