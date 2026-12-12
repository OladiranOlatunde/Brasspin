import { withSeatHandlers } from "@/server/passes/runtime";

export const dynamic = "force-dynamic";

// ADR-035: Founding Annual Pass seats left. Public, no personal data, cacheable for a minute.
export async function GET() {
  return withSeatHandlers((handlers) => handlers.seats());
}
