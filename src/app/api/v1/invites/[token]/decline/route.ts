import { withInviteHandlers } from "@/server/invites/runtime";

export const dynamic = "force-dynamic";

// ADR-034: decline an invitation. The token in the path is the credential.
export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  return withInviteHandlers((handlers) => handlers.decline(request, token));
}
