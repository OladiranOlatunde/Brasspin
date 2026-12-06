import { withInviteHandlers } from "@/server/invites/runtime";

export const dynamic = "force-dynamic";

// ADR-034: resend one invitation.
export async function POST(request: Request, context: { params: Promise<{ offerRef: string; inviteId: string }> }) {
  const { offerRef, inviteId } = await context.params;
  return withInviteHandlers((handlers) => handlers.resend(request, offerRef, inviteId));
}
