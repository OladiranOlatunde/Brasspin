import { withWebhookHandler } from "@/server/passes/runtime";

export const dynamic = "force-dynamic";

// ADR-035: payment events for passes. The signature is the credential; no session, no Origin.
export async function POST(request: Request) {
  return withWebhookHandler(request);
}
