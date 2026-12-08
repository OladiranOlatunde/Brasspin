import { gzipSync } from "node:zlib";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { PIXEL_ATTRIBUTION_WINDOW_DAYS, PIXEL_SCRIPT_MAX_AGE_SECONDS, PIXEL_SCRIPT_MAX_GZIP_BYTES } from "@/config/constants";
import { PIXEL_SCRIPT } from "@/server/pixel/script";
import { PIXEL_SCRIPT_ETAG, servePixelScript } from "@/server/pixel/serve";

// The script's behaviour is checked by running its real source in a vm with a fake window and document.

type Sent = { url: string; body: Record<string, unknown>; viaFetch: boolean };
type Options = {
  search?: string;
  pathname?: string;
  attrs?: Record<string, string>;
  storage?: Record<string, string>;
  cookie?: string;
  beacon?: boolean;
  now?: number;
};

async function load(options: Options = {}) {
  const storage = new Map(Object.entries(options.storage ?? {}));
  const storageKeysWritten = new Set<string>();
  const cookieWrites: string[] = [];
  const jar = new Map<string, string>();
  for (const part of (options.cookie ?? "").split("; ").filter(Boolean)) jar.set(part.split("=")[0] as string, part.split("=")[1] as string);
  const pending: Promise<void>[] = [];
  const sent: Sent[] = [];
  const attrs = { "data-site": "bp_site_abcd1234", ...(options.attrs ?? {}) };
  const document = {
    currentScript: { src: "https://app.test/p.js", getAttribute: (name: string) => attrs[name as keyof typeof attrs] ?? null },
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    set cookie(value: string) {
      cookieWrites.push(value);
      const [pair = ""] = value.split(";");
      const [name = "", ...rest] = pair.split("=");
      if (/Max-Age=0/.test(value)) jar.delete(name);
      else jar.set(name, rest.join("="));
    },
  };
  const record = async (url: string, raw: unknown, viaFetch: boolean) => {
    const text = raw instanceof Blob ? await raw.text() : String(raw);
    sent.push({ url, body: JSON.parse(text), viaFetch });
  };
  const window = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storageKeysWritten.add(key);
        storage.set(key, value);
      },
      removeItem: (key: string) => void storage.delete(key),
    },
    location: { search: options.search ?? "", pathname: options.pathname ?? "/" },
    navigator: {
      sendBeacon: options.beacon === false ? undefined : (url: string, body: unknown) => (pending.push(record(url, body, false)), true),
    },
    crypto: { randomUUID: () => `uuid-${sent.length + pending.length + 1}` },
    fetch: (url: string, init: { body: string }) => (pending.push(record(url, init.body, true)), Promise.resolve()),
  };
  // The script runs in its own realm, so a fixed clock is given as that realm's `Date`.
  const clock = options.now === undefined ? {} : { Date: { now: () => options.now } };
  runInNewContext(PIXEL_SCRIPT, { window, document, URL, URLSearchParams, Blob, ...clock });
  type Bd = { track: (type: string, o?: object) => void; consent: (yes: boolean) => void };
  return {
    window,
    bd: (window as unknown as { bd: Bd }).bd,
    hasBd: "bd" in window,
    storage,
    storageKeysWritten,
    cookieWrites,
    flush: async () => {
      await Promise.all(pending);
      return sent;
    },
  };
}

describe("p.js size", () => {
  it(`is under ${PIXEL_SCRIPT_MAX_GZIP_BYTES} bytes gzipped (PRD 10.8.2)`, () => {
    const gzipped = gzipSync(Buffer.from(PIXEL_SCRIPT), { level: 9 }).byteLength;
    console.info(`p.js: ${Buffer.byteLength(PIXEL_SCRIPT)} bytes raw, ${gzipped} bytes gzipped`);
    expect(gzipped).toBeLessThan(PIXEL_SCRIPT_MAX_GZIP_BYTES);
  });
});

describe("p.js behaviour (PRD 10.8.2)", () => {
  it("stores bp_ref in a first-party cookie (SameSite=Lax; Secure; Max-Age = the window) and in localStorage with a timestamp", async () => {
    const page = await load({ search: "?bp_ref=tokABC_-123&utm_source=creator", now: 1_000_000 });
    expect(page.cookieWrites).toEqual([`bp_ref=tokABC_-123;Max-Age=${PIXEL_ATTRIBUTION_WINDOW_DAYS * 86400};Path=/;SameSite=Lax;Secure`]);
    expect(JSON.parse(page.storage.get("bp_ref") as string)).toEqual({ v: "tokABC_-123", t: 1_000_000 });
  });

  it("writes nothing but the one bp_ref key and cookie: no other identifier", async () => {
    const page = await load({ search: "?bp_ref=tok1" });
    page.bd.track("signup", { userRef: "u_1" });
    await page.flush();
    expect([...page.storageKeysWritten]).toEqual(["bp_ref"]);
    expect(page.cookieWrites.every((write) => write.startsWith("bp_ref="))).toBe(true);
  });

  it("does not store a malformed token", async () => {
    const page = await load({ search: "?bp_ref=" + encodeURIComponent("x y;z=<script>") });
    expect(page.cookieWrites).toEqual([]);
    expect(page.storage.size).toBe(0);
  });

  it("honours data-window-days of 7, 14 or 30 and falls back to 14 for anything else", async () => {
    expect((await load({ search: "?bp_ref=t1", attrs: { "data-window-days": "30" } })).cookieWrites[0]).toContain(`Max-Age=${30 * 86400}`);
    expect((await load({ search: "?bp_ref=t1", attrs: { "data-window-days": "9" } })).cookieWrites[0]).toContain(`Max-Age=${14 * 86400}`);
  });

  it("exposes window.bd = { track, consent }", async () => {
    const page = await load();
    expect(Object.keys(page.bd).sort()).toEqual(["consent", "track"]);
  });

  it("bd.track sends the stored ref, the site and a generated event id, with sendBeacon to the script's own origin", async () => {
    const page = await load({ storage: { bp_ref: JSON.stringify({ v: "tokSTORED", t: Date.now() }) } });
    page.bd.track("signup", { userRef: "u_1042" });
    expect(await page.flush()).toEqual([
      { url: "https://app.test/api/track/event", viaFetch: false, body: { site: "bp_site_abcd1234", type: "signup", event_id: expect.any(String), ref: "tokSTORED", user_ref: "u_1042" } },
    ]);
  });

  it("bd.track uses the founder's eventId when given, and reads the cookie when localStorage is empty", async () => {
    const page = await load({ cookie: "other=1; bp_ref=tokCOOKIE" });
    page.bd.track("purchase", { eventId: "order-77" });
    const [event] = await page.flush();
    expect(event?.body).toMatchObject({ type: "purchase", event_id: "order-77", ref: "tokCOOKIE" });
  });

  it("ignores a stored ref older than the attribution window", async () => {
    const old = Date.now() - 15 * 86_400_000;
    const page = await load({ storage: { bp_ref: JSON.stringify({ v: "tokOLD", t: old }) } });
    page.bd.track("signup");
    const [event] = await page.flush();
    expect(event?.body).not.toHaveProperty("ref");
  });

  it("falls back to fetch keepalive without credentials when sendBeacon is missing", async () => {
    const page = await load({ beacon: false });
    page.bd.track("trial");
    const [event] = await page.flush();
    expect(event).toMatchObject({ viaFetch: true, body: { type: "trial" } });
  });

  it("refuses an event type outside signup, trial and purchase", async () => {
    const page = await load();
    page.bd.track("refund");
    page.bd.track("verify");
    expect(await page.flush()).toEqual([]);
  });

  it("data-auto-path fires signup once on a matching path only", async () => {
    expect(await (await load({ attrs: { "data-auto-path": "/welcome" }, pathname: "/welcome" })).flush()).toHaveLength(1);
    expect(await (await load({ attrs: { "data-auto-path": "/welcome" }, pathname: "/other" })).flush()).toHaveLength(0);
  });

  it("?bp_verify=TOKEN sends a verify event", async () => {
    const page = await load({ search: "?bp_verify=verTok123" });
    expect((await page.flush())[0]?.body).toMatchObject({ type: "verify", site: "bp_site_abcd1234", ref: "verTok123" });
  });

  it("data-require-consent: stores and sends nothing until bd.consent(true), then behaves normally", async () => {
    const page = await load({ search: "?bp_ref=tokC&bp_verify=v1", attrs: { "data-require-consent": "true", "data-auto-path": "/" } });
    page.bd.track("signup");
    expect(page.cookieWrites).toEqual([]);
    expect(page.storage.size).toBe(0);
    expect(await page.flush()).toEqual([]);
    page.bd.consent(true);
    page.bd.track("signup");
    const sent = await page.flush();
    expect(page.storage.has("bp_ref")).toBe(true);
    expect(sent.map((event) => event.body.type).sort()).toEqual(["signup", "signup", "verify"]);
  });

  it("bd.consent(false) clears what was stored and stops sending", async () => {
    const page = await load({ search: "?bp_ref=tokC" });
    expect(page.storage.has("bp_ref")).toBe(true);
    page.bd.consent(false);
    expect(page.storage.has("bp_ref")).toBe(false);
    expect(page.cookieWrites.at(-1)).toContain("Max-Age=0");
    page.bd.track("signup");
    expect(await page.flush()).toEqual([]);
  });

  it("does nothing, and defines no window.bd, without a data-site attribute", async () => {
    const page = await load({ attrs: { "data-site": "" } });
    expect(page.hasBd).toBe(false);
  });
});

describe("p.js privacy (PRD 10.8.2 step 7)", () => {
  it("has no fingerprinting API, no third-party URL, no analytics identifier", () => {
    for (const forbidden of [/canvas/i, /fingerprint/i, /userAgent/, /AudioContext/, /WebGL/i, /screen\./, /plugins/, /https?:\/\//, /XMLHttpRequest/, /document\.referrer/, /geolocation/]) {
      expect(PIXEL_SCRIPT, String(forbidden)).not.toMatch(forbidden);
    }
  });

  it("touches storage only under the key bp_ref", () => {
    const keys = [...PIXEL_SCRIPT.matchAll(/(?:setItem|getItem|removeItem)\(([^,)]+)/g)].map((match) => match[1]);
    expect(new Set(keys)).toEqual(new Set(["K"]));
    expect(PIXEL_SCRIPT).toContain('K="bp_ref"');
    expect([...PIXEL_SCRIPT.matchAll(/d\.cookie=([^;]+)/g)].every((match) => /^K\+/.test(match[1] as string))).toBe(true);
  });
});

describe("GET /p.js", () => {
  const get = (headers: Record<string, string> = {}) => servePixelScript(new Request("https://app.test/p.js", { headers }));

  it("serves the script as JavaScript with a strong ETag and a short public cache, not immutable", async () => {
    const response = get();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/javascript; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe(`public, max-age=${PIXEL_SCRIPT_MAX_AGE_SECONDS}, stale-while-revalidate=86400`);
    expect(response.headers.get("cache-control")).not.toContain("immutable");
    expect(response.headers.get("etag")).toBe(PIXEL_SCRIPT_ETAG);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await response.text()).toBe(PIXEL_SCRIPT);
  });

  it("answers 304 with no body to a matching If-None-Match (also weak, listed and *)", async () => {
    for (const header of [PIXEL_SCRIPT_ETAG, `W/${PIXEL_SCRIPT_ETAG}`, `"other", ${PIXEL_SCRIPT_ETAG}`, "*"]) {
      const response = get({ "if-none-match": header });
      expect(response.status, header).toBe(304);
      expect(await response.text()).toBe("");
      expect(response.headers.get("etag")).toBe(PIXEL_SCRIPT_ETAG);
    }
    expect(get({ "if-none-match": '"stale"' }).status).toBe(200);
  });

  it("never sends Set-Cookie, on 200, 304 or HEAD (L-04)", () => {
    const responses = [get(), get({ "if-none-match": PIXEL_SCRIPT_ETAG }), servePixelScript(new Request("https://app.test/p.js", { method: "HEAD" })), get({ cookie: "session=abc" })];
    for (const response of responses) expect(response.headers.get("set-cookie")).toBeNull();
  });
});
