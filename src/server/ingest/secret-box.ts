import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// Encrypts a startup's signing secret for pixel_sites.secret_enc (PRD 10.4.2: AES-256-GCM, bytea). The AES key is
// derived (HKDF-SHA256) from PIXEL_SECRET_KEY with its own `info`, so no other key in the app is reused.
// Layout of the stored bytes: version(1) | iv(12) | tag(16) | ciphertext.
const VERSION = 1;
const INFO = "pixel-site-secret-v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

const deriveKey = (keyMaterial: string) => Buffer.from(hkdfSync("sha256", keyMaterial, "", INFO, 32));

export function sealSiteSecret(keyMaterial: string, secret: string): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(keyMaterial), iv);
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), body]);
}

// Null for anything that was not sealed under this key (wrong key, edited, too short). Never throws.
export function openSiteSecret(keyMaterial: string, sealed: Buffer): string | null {
  if (sealed.length < 1 + IV_BYTES + TAG_BYTES || sealed[0] !== VERSION) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(keyMaterial), sealed.subarray(1, 1 + IV_BYTES));
    decipher.setAuthTag(sealed.subarray(1 + IV_BYTES, 1 + IV_BYTES + TAG_BYTES));
    return Buffer.concat([decipher.update(sealed.subarray(1 + IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// A fresh signing secret: 256 random bits, shown to the founder once.
export function generateSiteSecret(): string {
  return `bp_sk_${randomBytes(32).toString("base64url")}`;
}
