import { withOperatorPassHandler } from "@/server/passes/operator-runtime";

export const dynamic = "force-dynamic";

// POST /api/v1/operator/passes: an operator grants a pass at amount 0, authenticated by OPERATOR_SECRET.
export async function POST(request: Request) {
  return withOperatorPassHandler((handler) => handler.grant(request));
}
