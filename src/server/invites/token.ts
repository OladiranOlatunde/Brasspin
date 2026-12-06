import { createHash, createHmac, randomBytes } from "node:crypto";
import { INVITE_TOKEN_BYTES } from "@/config/constants";

// Invite tokens (ADR-034 section 2.3, founder decision 5 Dec: 128 bits, single use, stored hashed).
// Server-only: it uses node:crypto.

// 16 random bytes, base64url: 22 characters, no padding.
export function newInviteToken(): string {
  return randomBytes(INVITE_TOKEN_BYTES).toString("base64url");
}

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{22}$/;

// The shape a real token has. A string that cannot be one is answered as "not open" without a lookup.
export function looksLikeInviteToken(value: string): boolean {
  return TOKEN_SHAPE.test(value);
}

// A 128-bit random value needs no slow hash: SHA-256 of the token is what is stored and looked up.
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

// Keyed hash of the lower-cased, trimmed address: the address lock and the suppression key. Keyed
// so a leaked table cannot be checked against a list of addresses.
export function hashInviteeEmail(secret: string, email: string): string {
  return createHmac("sha256", secret).update(`invitee_email:${email.trim().toLowerCase()}`, "utf8").digest("hex");
}

// "j***@example.com": what the wrong-address screen may show a token holder.
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}
