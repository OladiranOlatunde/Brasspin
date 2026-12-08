import { withInviteHandlers } from "@/server/invites/runtime";

export const dynamic = "force-dynamic";

// Ruling 14: email an Auth.js sign-in link to the address locked on the invite. Always 202. The token in the path is the credential.
export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  return withInviteHandlers((handlers) => handlers.signinLink(request, token));
}
