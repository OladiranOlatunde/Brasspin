import { featureGate } from "@/server/http/feature-gate";
import { withOfferHandlers } from "@/server/offers/runtime";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const off = featureGate("board");
  if (off) return off;
  return withOfferHandlers((handlers) => handlers.list(request));
}

export function POST(request: Request) {
  return withOfferHandlers((handlers) => handlers.create(request));
}
