import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { INVITE_TOKEN_BYTES } from "@/config/constants";

// Invite tokens (ADR-038 section 2.3, founder decision 5 Dec: 256 bits, single use, stored hashed).
// Server-only: it uses node:crypto.

// 32 random bytes, base64url: 43 characters, no padding.
export function newInviteToken(): string {
  return randomBytes(INVITE_TOKEN_BYTES).toString("base64url");
}

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

// The shape a real token has. A string that cannot be one is answered as "not open" without a lookup.
export function looksLikeInviteToken(value: string): boolean {
  return TOKEN_SHAPE.test(value);
}

// A 256-bit random value needs no slow hash: SHA-256 of the token is what is stored and looked up.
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

// ---- the token in the outbox (founder ruling, 7 Dec) ----
// The email lane needs the raw token, so it travels in the outbox payload, but never as plain text:
// AES-256-GCM under a key derived (HKDF-SHA256) from INVITE_HASH_SECRET. No new secret, no new dependency.
// The sender opens it, sends, then blanks the payload; expiry and revoke blank it too.
const SEAL_VERSION = "v1";
const SEAL_INFO = "invite-outbox-token-v1";

function sealKey(secret: string): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, "", SEAL_INFO, 32));
}

export function sealInviteToken(secret: string, token: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealKey(secret), iv);
  const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [SEAL_VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

// base64url ignores the unused trailing bits of its last character, so two different strings can decode to the same
// bytes and AES-GCM would accept both. A part is accepted only if it re-encodes to exactly the string given.
function decodeCanonical(part: string): Buffer | null {
  const bytes = Buffer.from(part, "base64url");
  return bytes.toString("base64url") === part ? bytes : null;
}

// Returns null for anything that is not a sealed token under this secret (wrong key, edited, blanked).
export function openSealedInviteToken(secret: string, sealed: unknown): string | null {
  if (typeof sealed !== "string") return null;
  const parts = sealed.split(".");
  if (parts.length !== 4 || parts[0] !== SEAL_VERSION) return null;
  const iv = decodeCanonical(parts[1] as string);
  const tag = decodeCanonical(parts[2] as string);
  const body = decodeCanonical(parts[3] as string);
  if (!iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", sealKey(secret), iv);
    decipher.setAuthTag(tag);
    const token = Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
    return looksLikeInviteToken(token) ? token : null;
  } catch {
    return null;
  }
}
