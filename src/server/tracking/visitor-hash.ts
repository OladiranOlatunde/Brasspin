import { createHmac } from "node:crypto";

// ip_hash for click_events (PRD 10.8.1 step 3): a keyed SHA-256 of the address under a salt that
// changes every UTC day. Raw addresses are never stored. The salt is derived from a server secret
// and the date, so it is not stored anywhere and a hash from one day cannot be linked to the
// next. HMAC-SHA-256 is used instead of a bare sha256(ip + salt) so the hash cannot be
// brute-forced from the small IPv4 space without the secret.
const dayOf = (now: Date) => now.toISOString().slice(0, 10);

export function createVisitorHasher(secret: string) {
  return (ip: string, now: Date): string => {
    const salt = createHmac("sha256", secret).update(`bp-visitor-salt:${dayOf(now)}`).digest();
    return createHmac("sha256", salt).update(ip).digest("hex");
  };
}

export type VisitorHasher = ReturnType<typeof createVisitorHasher>;
