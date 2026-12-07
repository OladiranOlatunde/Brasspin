import { describe, expect, it } from "vitest";
import {
  NOTE_MAX_CHARS,
  changesInputSchema,
  draftInputSchema,
  fixInputSchema,
  isValidDraftUrl,
  isValidPostUrl,
  postInputSchema,
} from "@/server/domain/deliverable-input";

describe("post URLs", () => {
  it("accepts https URLs on each platform's own hosts", () => {
    expect(isValidPostUrl("youtube", "https://www.youtube.com/watch?v=abc123")).toBe(true);
    expect(isValidPostUrl("youtube", "https://youtu.be/abc123")).toBe(true);
    expect(isValidPostUrl("tiktok", "https://www.tiktok.com/@a/video/1")).toBe(true);
    expect(isValidPostUrl("instagram", "https://www.instagram.com/reel/abc/")).toBe(true);
    expect(isValidPostUrl("x", "https://x.com/a/status/1")).toBe(true);
    expect(isValidPostUrl("x", "https://twitter.com/a/status/1")).toBe(true);
  });

  it("refuses another platform's host, a look-alike host, http, credentials, a port, and junk", () => {
    expect(isValidPostUrl("youtube", "https://www.tiktok.com/@a/video/1")).toBe(false);
    expect(isValidPostUrl("youtube", "https://youtube.com.evil.example/watch?v=1")).toBe(false);
    expect(isValidPostUrl("youtube", "https://evilyoutube.com/watch?v=1")).toBe(false);
    expect(isValidPostUrl("youtube", "http://www.youtube.com/watch?v=1")).toBe(false);
    expect(isValidPostUrl("youtube", "https://user:pw@www.youtube.com/watch?v=1")).toBe(false);
    expect(isValidPostUrl("youtube", "https://www.youtube.com:8443/watch?v=1")).toBe(false);
    expect(isValidPostUrl("youtube", "javascript:alert(1)")).toBe(false);
    expect(isValidPostUrl("youtube", "not a url")).toBe(false);
    expect(isValidPostUrl("youtube", `https://www.youtube.com/${"a".repeat(2100)}`)).toBe(false);
  });

  it("is case-insensitive about the host", () => {
    expect(isValidPostUrl("youtube", "https://WWW.YouTube.com/watch?v=1")).toBe(true);
  });
});

describe("draft URLs", () => {
  it("accepts the four private-link services in US-06", () => {
    for (const url of [
      "https://www.loom.com/share/abc",
      "https://drive.google.com/file/d/abc/view",
      "https://youtu.be/abc",
      "https://vm.tiktok.com/abc/",
    ]) {
      expect(isValidDraftUrl(url)).toBe(true);
    }
  });

  it("refuses any other host and anything not https", () => {
    expect(isValidDraftUrl("https://example.com/video")).toBe(false);
    expect(isValidDraftUrl("http://www.loom.com/share/abc")).toBe(false);
    expect(isValidDraftUrl("https://loom.com.evil.example/share/abc")).toBe(false);
  });
});

describe("input schemas", () => {
  it("a changes note is required and at most 300 characters", () => {
    expect(changesInputSchema.safeParse({ note: "x".repeat(NOTE_MAX_CHARS) }).success).toBe(true);
    expect(changesInputSchema.safeParse({ note: "x".repeat(NOTE_MAX_CHARS + 1) }).success).toBe(false);
    expect(changesInputSchema.safeParse({ note: "   " }).success).toBe(false);
    expect(changesInputSchema.safeParse({}).success).toBe(false);
  });

  it("a fix note is optional but bounded", () => {
    expect(fixInputSchema.safeParse({}).success).toBe(true);
    expect(fixInputSchema.safeParse({ note: "Please show the price." }).success).toBe(true);
    expect(fixInputSchema.safeParse({ note: "x".repeat(NOTE_MAX_CHARS + 1) }).success).toBe(false);
  });

  it("refuses unknown fields so nothing is silently ignored", () => {
    expect(draftInputSchema.safeParse({ url: "https://www.loom.com/share/a", extra: 1 }).success).toBe(false);
    expect(postInputSchema.safeParse({ platform: "youtube", url: "https://youtu.be/a", disclosure_attested: true, extra: 1 }).success).toBe(false);
  });

  it("a post needs a known platform and a boolean attestation", () => {
    expect(postInputSchema.safeParse({ platform: "myspace", url: "https://youtu.be/a", disclosure_attested: true }).success).toBe(false);
    expect(postInputSchema.safeParse({ platform: "youtube", url: "https://youtu.be/a" }).success).toBe(false);
    expect(postInputSchema.safeParse({ platform: "youtube", url: "https://youtu.be/a", disclosure_attested: "yes" }).success).toBe(false);
  });
});
