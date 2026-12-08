import { describe, expect, it } from "vitest";
import { readCappedBody } from "@/server/ingest/body";

const stream = (chunks: Uint8Array[], onPull?: () => void) => {
  let index = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      onPull?.();
      const chunk = chunks[index++];
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
  });
};

const post = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  new Request("https://app.test/api/track/event", {
    method: "POST",
    body,
    headers,
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  } as RequestInit);

describe("readCappedBody", () => {
  it("returns the bytes of a body under the cap", async () => {
    const result = await readCappedBody(post("hello"), 10);
    expect(result.ok && new TextDecoder().decode(result.bytes)).toBe("hello");
  });

  it("accepts a body of exactly the cap and refuses one byte more", async () => {
    expect((await readCappedBody(post("a".repeat(10)), 10)).ok).toBe(true);
    expect(await readCappedBody(post("a".repeat(11)), 10)).toEqual({ ok: false, reason: "too_large" });
  });

  it("refuses on the declared Content-Length without reading the stream", async () => {
    let pulls = 0;
    const request = post(stream([new Uint8Array(5)], () => pulls++), { "content-length": "11" });
    expect(await readCappedBody(request, 10)).toEqual({ ok: false, reason: "too_large" });
    expect(pulls).toBe(0);
  });

  it("stops reading at the cap when no Content-Length is sent, and never pulls the rest", async () => {
    let pulls = 0;
    const chunk = new Uint8Array(4);
    const endless = stream(Array.from({ length: 1000 }, () => chunk), () => pulls++);
    expect(await readCappedBody(post(endless), 10)).toEqual({ ok: false, reason: "too_large" });
    // Three chunks of four bytes cross the cap of ten; the reader is cancelled right there.
    expect(pulls).toBeLessThanOrEqual(5);
  });

  it("stops at the cap when Content-Length understates the body", async () => {
    const result = await readCappedBody(post("a".repeat(100), { "content-length": "3" }), 10);
    expect(result).toEqual({ ok: false, reason: "too_large" });
  });

  it("treats a request with no body as empty", async () => {
    const result = await readCappedBody(new Request("https://app.test/x", { method: "POST" }), 10);
    expect(result.ok && result.bytes.byteLength).toBe(0);
  });
});
