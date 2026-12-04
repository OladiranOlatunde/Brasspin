import { describe, expect, it } from "vitest";
import { BRAND } from "@/config/brand";
import { classifyVisit } from "@/server/domain/tracking/classify";
import { mintClickToken } from "@/server/domain/tracking/click-token";
import { buildDestinationUrl } from "@/server/domain/tracking/destination";
import { normalizeLinkCode } from "@/server/domain/tracking/link-code";

const headers = (values: Record<string, string>) => new Headers(values);

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SAFARI_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

describe("buildDestinationUrl", () => {
  const input = {
    destinationUrl: "https://acme.example.com/start",
    clickToken: "tok_abc-123",
    offerSlug: "make-videos-x7k2",
    linkCode: "alex-acme",
  };

  it("adds bp_ref and the four UTM parameters (PRD 7.4.4)", () => {
    const url = new URL(buildDestinationUrl(input) ?? "");
    expect(url.origin + url.pathname).toBe("https://acme.example.com/start");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      bp_ref: "tok_abc-123",
      utm_source: BRAND.name.toLowerCase(),
      utm_medium: "creator",
      utm_campaign: "make-videos-x7k2",
      utm_content: "alex-acme",
    });
  });

  it("keeps the founder's own query and fragment", () => {
    const url = new URL(buildDestinationUrl({ ...input, destinationUrl: "https://acme.example.com/p?plan=pro&x=1#pricing" }) ?? "");
    expect(url.searchParams.get("plan")).toBe("pro");
    expect(url.searchParams.get("x")).toBe("1");
    expect(url.hash).toBe("#pricing");
  });

  it("replaces a bp_ref or utm_source the founder's URL already carries, so it cannot pre-set the token", () => {
    const url = new URL(
      buildDestinationUrl({ ...input, destinationUrl: "https://acme.example.com/?bp_ref=forged&utm_source=other" }) ?? "",
    );
    expect(url.searchParams.getAll("bp_ref")).toEqual(["tok_abc-123"]);
    expect(url.searchParams.getAll("utm_source")).toEqual([BRAND.name.toLowerCase()]);
  });

  it("leaves bp_ref out when the visit is not counted", () => {
    const url = new URL(buildDestinationUrl({ ...input, clickToken: null }) ?? "");
    expect(url.searchParams.has("bp_ref")).toBe(false);
    expect(url.searchParams.get("utm_source")).toBe(BRAND.name.toLowerCase());
  });

  it("encodes values so a slug or code cannot add a parameter or split the URL", () => {
    const url = new URL(buildDestinationUrl({ ...input, offerSlug: "a&b=c\r\nSet-Cookie: x=1", linkCode: "z#frag" }) ?? "");
    expect(url.searchParams.get("utm_campaign")).toBe("a&b=c\r\nSet-Cookie: x=1");
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.hash).toBe("");
    expect(buildDestinationUrl({ ...input, offerSlug: "a\r\nSet-Cookie: x=1" })).not.toMatch(/[\r\n]/);
  });

  it.each([
    ["http", "http://acme.example.com"],
    ["javascript:", "javascript:alert(1)"],
    ["data:", "data:text/html,hi"],
    ["a credentialed URL", "https://user:pass@acme.example.com"],
    ["a bare host", "https://localhost/"],
    ["a protocol-relative URL", "//evil.example.com"],
    ["a relative path", "/offers"],
    ["not a URL", "not a url"],
    ["empty", ""],
  ])("returns null for %s", (_label, destinationUrl) => {
    expect(buildDestinationUrl({ ...input, destinationUrl })).toBeNull();
  });
});

describe("mintClickToken", () => {
  it("is 22 base64url characters for 128 bits", () => {
    const token = mintClickToken((n) => new Uint8Array(n).fill(255));
    expect(token).toBe("_____________________w");
    expect(token).toHaveLength(22);
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it("uses only URL-safe characters for any bytes", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const token = mintClickToken((n) => Uint8Array.from({ length: n }, (_v, i) => (seed * 31 + i * 17) % 256));
      expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    }
  });

  it("is deterministic for the same bytes and different for different bytes", () => {
    const a = mintClickToken((n) => new Uint8Array(n).fill(1));
    expect(mintClickToken((n) => new Uint8Array(n).fill(1))).toBe(a);
    expect(mintClickToken((n) => new Uint8Array(n).fill(2))).not.toBe(a);
  });

  it("refuses a source that returns the wrong number of bytes", () => {
    expect(() => mintClickToken(() => new Uint8Array(8))).toThrow("16 random bytes");
  });
});

describe("normalizeLinkCode", () => {
  it("lower-cases, so lookup is case-insensitive", () => {
    expect(normalizeLinkCode("Alex-Acme")).toBe("alex-acme");
  });

  it.each(["abc", "a-b", "a".repeat(40), "7k3m9qxa"])("accepts %s", (code) => {
    expect(normalizeLinkCode(code)).toBe(code);
  });

  it.each(["", "ab", "a".repeat(41), "-abc", "ab c", "ab_c", "ab/c", "..", "%2e%2e", "ab\ncd", "caf\u00e9"])(
    "rejects %j",
    (code) => {
      expect(normalizeLinkCode(code)).toBeNull();
    },
  );
});

describe("classifyVisit", () => {
  it.each([
    ["Chrome on Windows", CHROME],
    ["Safari on iPhone", SAFARI_IOS],
    ["a phone brand with 'bot' in its name", "Mozilla/5.0 (Linux; Android 12; Cubot X50) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"],
  ])("counts %s as a browser", (_label, agent) => {
    expect(classifyVisit(headers({ "user-agent": agent }))).toBe("browser");
  });

  it.each([
    ["Googlebot", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"],
    ["Bingbot", "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"],
    ["AhrefsBot", "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)"],
    ["a headless browser", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/120.0.0.0 Safari/537.36"],
    ["curl", "curl/8.4.0"],
    ["python-requests", "python-requests/2.31.0"],
    ["Go http client", "Go-http-client/2.0"],
    ["a generic crawler", "SomeCrawler/1.0"],
  ])("treats %s as a bot", (_label, agent) => {
    expect(classifyVisit(headers({ "user-agent": agent }))).toBe("bot");
  });

  it.each([
    ["Slack", "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)"],
    ["Twitter", "Twitterbot/1.0"],
    ["Facebook", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"],
    ["WhatsApp", "WhatsApp/2.23.20.0 A"],
    ["Telegram", "TelegramBot (like TwitterBot)"],
    ["Discord", "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"],
    ["LinkedIn", "LinkedInBot/1.0 (compatible; Mozilla/5.0)"],
  ])("treats a %s link preview as a preview", (_label, agent) => {
    expect(classifyVisit(headers({ "user-agent": agent }))).toBe("preview");
  });

  it.each([
    ["Purpose: prefetch", { purpose: "prefetch" }],
    ["Sec-Purpose: prefetch;prerender", { "sec-purpose": "prefetch;prerender" }],
    ["X-Moz: prefetch", { "x-moz": "prefetch" }],
    ["X-Purpose: preview", { "x-purpose": "preview" }],
  ])("treats %s as a preview even from a browser agent", (_label, extra) => {
    expect(classifyVisit(headers({ "user-agent": CHROME, ...extra }))).toBe("preview");
  });

  it("is unknown when there is no user agent, or an agent that is not a browser", () => {
    expect(classifyVisit(headers({}))).toBe("unknown");
    expect(classifyVisit(headers({ "user-agent": "   " }))).toBe("unknown");
    expect(classifyVisit(headers({ "user-agent": "SomeAppHttp/3" }))).toBe("unknown");
  });
});
