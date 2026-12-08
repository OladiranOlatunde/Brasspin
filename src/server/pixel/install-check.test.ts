import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/p.js/route";
import { createInstallCheck, installStatus } from "@/server/pixel/install-check";

const FIRST = new Date("2026-12-08T10:00:00.000Z");
const LAST = new Date("2026-12-08T11:00:00.000Z");

describe("install check", () => {
  it("is waiting before any event, and when the startup has no pixel site", () => {
    expect(installStatus(null)).toEqual({ state: "waiting", verifiedAt: null, lastEventAt: null });
    expect(installStatus({ verifiedAt: null, lastEventAt: null }).state).toBe("waiting");
  });

  it("is verified, with the time of the first ping, once a verify event arrived", () => {
    expect(installStatus({ verifiedAt: FIRST, lastEventAt: LAST })).toEqual({ state: "verified", verifiedAt: FIRST, lastEventAt: LAST });
  });

  it("is receiving_events when events arrived but no verify ping did", () => {
    expect(installStatus({ verifiedAt: null, lastEventAt: LAST }).state).toBe("receiving_events");
  });

  it("answers from the repository only", async () => {
    const check = createInstallCheck({ findSiteSeen: async (startupId) => (startupId === "s1" ? { verifiedAt: FIRST, lastEventAt: LAST } : null) });
    expect((await check.check("s1")).state).toBe("verified");
    expect((await check.check("s2")).state).toBe("waiting");
  });

  it("makes no network call: no fetch, http, dns or URL of a founder is read in the install check (SSRF rule, ADR-005)", () => {
    for (const file of ["install-check.ts", "install-check.drizzle.ts"]) {
      const source = readFileSync(`src/server/pixel/${file}`, "utf8").replace(/\/\/.*$/gm, "");
      for (const pattern of [/\bfetch\s*\(/, /node:(http|https|net|dns|tls)/, /\bundici\b/, /\baxios\b/, /XMLHttpRequest/, /websiteUrl|website_url|product_url|destination_url/]) {
        expect(source, `${file} ${pattern}`).not.toMatch(pattern);
      }
    }
  });
});

describe("the /p.js route file", () => {
  it("answers GET with the script and no Set-Cookie", async () => {
    const response = GET(new Request("https://app.test/p.js", { headers: { cookie: "session=abc" } }));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect((await response.text()).length).toBeGreaterThan(500);
  });
});
