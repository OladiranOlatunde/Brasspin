import { createHmac, timingSafeEqual } from "node:crypto";
import { PIXEL_CLOCK_SKEW_SECONDS } from "@/config/constants";

// X-BD-Signature: t=<unix seconds>,v1=<hex HMAC_SHA256(secret, t + "." + rawBody)> (PRD 10.6.3, C-29).
// The signed text is built from the raw bytes as received, never from a re-serialised body.

export type ParsedSignature = { timestamp: number; digest: Buffer };

const HEADER = /^t=(\d{1,12}),v1=([0-9a-fA-F]{64})$/;

export function parseSignatureHeader(header: string | null): ParsedSignature | null {
  const match = header === null ? null : HEADER.exec(header.trim());
  if (!match) return null;
  return { timestamp: Number(match[1]), digest: Buffer.from(match[2] as string, "hex") };
}

export function signBody(secret: string, timestamp: number, rawBody: Uint8Array): Buffer {
  return createHmac("sha256", secret).update(`${timestamp}.`, "utf8").update(rawBody).digest();
}

// Both directions: a timestamp too far in the future is as suspect as one too old.
export function withinClockSkew(timestamp: number, now: Date, skewSeconds = PIXEL_CLOCK_SKEW_SECONDS): boolean {
  return Math.abs(Math.floor(now.getTime() / 1000) - timestamp) <= skewSeconds;
}

// Constant-time compare of the two 32-byte digests. The lengths are fixed by the header regex, so the
// length guard leaks nothing the caller does not already know.
export function digestMatches(expected: Buffer, given: Buffer, compare: (a: Buffer, b: Buffer) => boolean = timingSafeEqual): boolean {
  return expected.length === given.length && compare(expected, given);
}

export function verifySignature(secret: string, parsed: ParsedSignature, rawBody: Uint8Array): boolean {
  return digestMatches(signBody(secret, parsed.timestamp, rawBody), parsed.digest);
}
