import { withInviteHandlers } from "@/server/invites/runtime";

export const dynamic = "force-dynamic";

// ADR-034: the founder's invitations for one offer. offerRef is the offer's id.
export async function POST(request: Request, context: { params: Promise<{ offerRef: string }> }) {
  const { offerRef } = await context.params;
  return withInviteHandlers((handlers) => handlers.create(request, offerRef));
}

export async function GET(request: Request, context: { params: Promise<{ offerRef: string }> }) {
  const { offerRef } = await context.params;
  return withInviteHandlers((handlers) => handlers.list(request, offerRef));
}
