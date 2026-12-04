import { withOfferHandlers } from "@/server/offers/runtime";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withOfferHandlers((handlers) => handlers.list(request));
}

export function POST(request: Request) {
  return withOfferHandlers((handlers) => handlers.create(request));
}
