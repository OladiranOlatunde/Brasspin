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

// Node ignores padding and unused trailing bits. Require the exact spelling emitted by seal.
function decodeCanonical(part: string): Buffer | null {
  const bytes = Buffer.from(part, "base64url");
  return bytes.toString("base64url") === part ? bytes : null;
}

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
        const [iv, tag, body] = parts.slice(1).map(decodeCanonical);
        if (!iv || !tag || !body) return null;
        const decipher = createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
      } catch {
        return null;
      }
    },
  };
}
