import "server-only";
import { headers } from "next/headers";
import { getSession } from "@/auth";
import { withInviteHandlers } from "@/server/invites/runtime";
import { maskEmail } from "@/server/invites/token";
import { acceptViewFrom } from "./invite-contract";
import type { AcceptView } from "./invite-types";

// What /invite/[token] shows, read through Backend's own view handler (its rate limit, its one not-open answer). The
// token is a credential: it goes into the call and nowhere else (not a log, a cache key or an analytics event).
export async function loadInvite(token: string): Promise<AcceptView> {
  try {
    const incoming = await headers();
    const forwarded = new Headers();
    for (const name of ["x-vercel-forwarded-for", "x-forwarded-for", "x-real-ip"]) {
      const value = incoming.get(name);
      if (value) forwarded.set(name, value);
    }
    const request = new Request(`http://internal.invalid/api/v1/invites/${encodeURIComponent(token)}`, { headers: forwarded });
    const [response, session] = await Promise.all([withInviteHandlers((handlers) => handlers.view(request, token)), getSession()]);
    const email = session?.user?.email ?? null;
    const body: unknown = await response.json().catch(() => null);
    return acceptViewFrom(response.status, body, {
      signedIn: session?.user?.id != null,
      maskedSessionEmail: email === null ? null : maskEmail(email),
    });
  } catch {
    return { state: "load_failed" };
  }
}
