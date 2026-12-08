import { handlePreflight } from "@/server/ingest/handler";
import { runIngest } from "@/server/ingest/runtime";

export const dynamic = "force-dynamic";

// PRD 10.6.3: event ingest. The signature or the registered Origin is the credential; no session, no cookie.
export async function POST(request: Request) {
  return runIngest(request);
}

// CORS preflight for a browser that sends the event as application/json.
export async function OPTIONS(request: Request) {
  return handlePreflight(request);
}
