import { NextResponse, type NextRequest } from "next/server";
import { getDatabase } from "@/db/connect";
import { limitPublicPage } from "@/server/rate-limit/public-pages";
import { createRateLimitStore } from "@/server/rate-limit/repository.drizzle";

// Public-page rate limit (PRD 11.3: 120/min/IP). The logic and the route list live in
// src/server/rate-limit/public-pages.ts; this file only builds its dependencies from the
// environment. It runs on the Node.js middleware runtime (ADR-041), because the pg pool cannot run on the Edge
// runtime. The pool is the one the rest of the app uses, cached for the life of the process.
//
// With DATABASE_URL or RATE_LIMIT_SECRET missing, it does nothing (fail open, see the module above).

// The matcher must be a literal. Keep it equal to PUBLIC_PAGE_PATTERNS.
export const config = { runtime: "nodejs", matcher: ["/", "/offers", "/offers/:slug"] };

export async function middleware(request: NextRequest) {
  const databaseUrl = process.env.DATABASE_URL;
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!databaseUrl || !secret) return NextResponse.next();

  const limited = await limitPublicPage(
    {
      store: createRateLimitStore(getDatabase(databaseUrl)),
      secret,
      now: () => new Date(),
      onError: (error) => {
        // Name and code only: a database error message can carry values.
        const { name, code } = (error ?? {}) as { name?: string; code?: string };
        console.error(JSON.stringify({ event: "public_page_limit.failed", name, code }));
      },
    },
    { method: request.method, pathname: request.nextUrl.pathname, headers: request.headers },
  );
  return limited ?? NextResponse.next();
}
