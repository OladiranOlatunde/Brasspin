import { describe, expect, it } from "vitest";
import { initials, isAllowedEmbed, isFirstPartyAsset, isSafeHomeUrl, poweredByHref } from "./wrapper-links";

describe("isAllowedEmbed", () => {
  it.each(["https://www.youtube-nocookie.com/embed/abc123", "https://www.loom.com/embed/abc123"])("allows %s", (url) => {
    expect(isAllowedEmbed(url)).toBe(true);
  });

  it.each([
    "http://www.youtube-nocookie.com/embed/abc",
    "https://www.youtube.com/embed/abc",
    "https://evil.example/embed/abc",
    "https://www.youtube-nocookie.com.evil.example/embed/abc",
    "https://user:pass@www.loom.com/embed/abc",
    "javascript:alert(1)",
    "//www.loom.com/embed/abc",
    "",
  ])("rejects %j", (url) => {
    expect(isAllowedEmbed(url)).toBe(false);
  });
});

describe("isFirstPartyAsset", () => {
  it("accepts a path on our own origin", () => {
    expect(isFirstPartyAsset("/assets/poster.webp")).toBe(true);
  });

  it.each([
    "https://i.ytimg.com/vi/abc/hq.jpg",
    "//cdn.example/x.png",
    "/\\evil.example/x.png",
    "data:image/png;base64,AAAA",
    "poster.png",
    "/a\nb",
    "",
    null,
    undefined,
  ])("rejects %j", (src) => {
    expect(isFirstPartyAsset(src)).toBe(false);
  });
});

describe("isSafeHomeUrl", () => {
  it("allows only plain https", () => {
    expect(isSafeHomeUrl("https://northwind.example")).toBe(true);
    expect(isSafeHomeUrl("http://northwind.example")).toBe(false);
    expect(isSafeHomeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHomeUrl("https://user:pass@northwind.example")).toBe(false);
    expect(isSafeHomeUrl(null)).toBe(false);
  });
});

describe("poweredByHref", () => {
  it("links to the board with the wrapper's code, encoded", () => {
    expect(poweredByHref("dana-northwind")).toBe("/offers?ref=wrapper_dana-northwind");
    expect(poweredByHref("a&b=c")).toBe("/offers?ref=wrapper_a%26b%3Dc");
  });
});

describe("initials", () => {
  it("takes up to two letters", () => {
    expect(initials("Dana Okoye")).toBe("DO");
    expect(initials("  dana  ")).toBe("D");
    expect(initials("Ana Maria Lopez")).toBe("AM");
    expect(initials("")).toBe("");
  });
});
