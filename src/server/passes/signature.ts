import { createHmac, timingSafeEqual } from "node:crypto";
import { WEBHOOK_TOLERANCE_SECONDS } from "@/config/constants";

// Webhook signature check, by hand with HMAC-SHA256 (no SDK, no new dependency). The scheme is the
// Standard Webhooks one the payment provider uses: headers `webhook-id`, `webhook-timestamp` and
// `webhook-signature` ("v1,<base64>" , several separated by spaces); signed text is
// `${id}.${timestamp}.${rawBody}`; the key is the secret's UTF-8 bytes.
// UNVERIFIED against a live sandbox delivery: confirm the first real delivery verifies before launch.

export type SignatureCheck = { ok: true; id: string } | { ok: false; reason: "missing_headers" | "bad_timestamp" | "stale" | "bad_signature" };

const TIMESTAMP = /^\d{1,12}$/;

export function signWebhook(secret: string, id: string, timestamp: string, body: string): string {
  return createHmac("sha256", Buffer.from(secret, "utf8")).update(`${id}.${timestamp}.${body}`, "utf8").digest("base64");
}

export function verifyWebhook(
  input: { secret: string; headers: Headers; rawBody: string; now: Date; toleranceSeconds?: number },
): SignatureCheck {
  const id = input.headers.get("webhook-id");
  const timestamp = input.headers.get("webhook-timestamp");
  const header = input.headers.get("webhook-signature");
  if (!id || !timestamp || !header || id.length > 200) return { ok: false, reason: "missing_headers" };
  if (!TIMESTAMP.test(timestamp)) return { ok: false, reason: "bad_timestamp" };

  // Replay protection: a signed delivery is only good for a few minutes, in either direction.
  const toleranceSeconds = input.toleranceSeconds ?? WEBHOOK_TOLERANCE_SECONDS;
  const skew = Math.abs(Math.floor(input.now.getTime() / 1000) - Number(timestamp));
  if (skew > toleranceSeconds) return { ok: false, reason: "stale" };

  const expected = Buffer.from(signWebhook(input.secret, id, timestamp, input.rawBody), "utf8");
  for (const candidate of header.split(" ")) {
    const [version, value] = candidate.split(",", 2);
    if (version !== "v1" || !value) continue;
    const given = Buffer.from(value, "utf8");
    // timingSafeEqual needs equal lengths; a different length cannot match.
    if (given.length === expected.length && timingSafeEqual(given, expected)) return { ok: true, id };
  }
  return { ok: false, reason: "bad_signature" };
}
