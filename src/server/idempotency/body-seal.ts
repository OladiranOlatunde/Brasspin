import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// Seals a stored idempotent response so a database reader cannot recover a credential from it (B-1, Codex
// finding on #124: the invite create and resend responses carry the private link). AES-256-GCM under a key
// derived (HKDF-SHA256) from a server secret, the same scheme as the invite token in the outbox. No new secret.
// Format: v1.iv.tag.ciphertext, each part base64url.
export type BodySeal = {
  seal: (text: string) => string;
  // Null for anything that is not sealed under this secret (wrong key, edited, not sealed at all).
  open: (sealed: string) => string | null;
};

const VERSION = "v1";
const INFO = "idempotency-response-v1";

export function createBodySeal(secret: string): BodySeal {
  const key = Buffer.from(hkdfSync("sha256", secret, "", INFO, 32));
  return {
    seal(text) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
      return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
    },
    open(sealed) {
      const parts = sealed.split(".");
      if (parts.length !== 4 || parts[0] !== VERSION) return null;
      try {
        const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(parts[1] as string, "base64url"));
        decipher.setAuthTag(Buffer.from(parts[2] as string, "base64url"));
        return Buffer.concat([decipher.update(Buffer.from(parts[3] as string, "base64url")), decipher.final()]).toString("utf8");
      } catch {
        return null;
      }
    },
  };
}
