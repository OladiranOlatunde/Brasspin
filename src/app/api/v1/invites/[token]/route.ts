import { withInviteHandlers } from "@/server/invites/runtime";

export const dynamic = "force-dynamic";

// ADR-034: what the invited creator sees before signing in. The token in the path is the credential.
export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  return withInviteHandlers((handlers) => handlers.view(request, token));
}
