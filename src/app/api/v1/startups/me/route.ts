import { withStartupHandlers } from "@/server/startups/runtime";

export const dynamic = "force-dynamic";

export function PUT(request: Request) {
  return withStartupHandlers((handlers) => handlers.put(request));
}
