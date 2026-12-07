import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FLAGGED_PATHS, isFeatureEnabled, isPathEnabled, readFeatureFlags } from "@/config/feature-flags";
import { featureGate } from "@/server/http/feature-gate";
import { navItemsFor } from "@/components/shell/nav-config";

// QA, independent of Backend's own tests (src/config/feature-flags.test.ts, src/server/http/feature-gate.test.ts).
// Source: founder decision 2 (5 Dec 2026) and ADR-036 (proposed) sections 2.1 to 2.5. The path lists below are
// written out by hand from the ADR tables, NOT read from FLAGGED_PATHS, so a wrong list cannot pass by agreeing
// with itself. The page, nav and marketing guards were expected failures until #130; they are plain tests now.

type Combo = { board: boolean; applications: boolean };
const COMBOS: Combo[] = [
  { board: false, applications: false }, // launch configuration, invite-only
  { board: true, applications: false }, // browse-only
  { board: false, applications: true }, // supported, unadvertised (OQ-76)
  { board: true, applications: true }, // PRD v1.4 behaviour
];
const flagsOf = (c: Combo) => ({ boardEnabled: c.board, applicationsEnabled: c.applications });

// ADR-036 section 2.3, board column.
const BOARD_PATHS = ["/offers", "/offers/acme-launch"];
// ADR-036 section 2.3, applications column.
const APPLICATION_PATHS = [
  "/offers/acme-launch/apply",
  "/api/v1/offers/acme-launch/applications",
  "/api/v1/applications/0b6f/accept",
  "/api/v1/applications/0b6f/decline",
  "/founder/applications",
];
// ADR-036 section 2.4: must work with both flags off. The unsubscribe link is policy (section 2.3).
const ALWAYS_ON = [
  "/",
  "/pricing",
  "/invite/some-token",
  "/founder/offers",
  "/founder/offers/new",
  "/api/v1/offers/acme-launch/publish",
  "/api/v1/startups/me",
  "/try/abc123",
  "/try/abc123/link",
  "/r/receipt-id",
  "/api/health",
  "/alerts/unsubscribe",
  "/creator/invitations/abc",
];

describe("flag values (ADR-036 2.1): default OFF, fail closed", () => {
  it("both flags are OFF when nothing is set", () => {
    expect(readFeatureFlags({}, () => {})).toEqual({ boardEnabled: false, applicationsEnabled: false });
  });

  it("only the exact text true (after trimming) turns a flag on", () => {
    expect(readFeatureFlags({ BOARD_ENABLED: "true", APPLICATIONS_ENABLED: " true\n" }, () => {})).toEqual({
      boardEnabled: true,
      applicationsEnabled: true,
    });
  });

  it.each(["TRUE", "True", "1", "yes", "on", "enabled", "tru", "true;", "t", "y", "null", "undefined"])(
    "%j leaves the feature OFF and is reported once, by variable name only",
    (value) => {
      const warned: string[] = [];
      const flags = readFeatureFlags({ BOARD_ENABLED: value }, (variable) => warned.push(variable));
      expect(flags.boardEnabled).toBe(false);
      expect(warned).toEqual(["BOARD_ENABLED"]);
    },
  );

  it.each([undefined, "", "   ", "false"])("%j is off without a warning", (value) => {
    const warned: string[] = [];
    expect(readFeatureFlags({ BOARD_ENABLED: value, APPLICATIONS_ENABLED: value }, (v) => warned.push(v))).toEqual({
      boardEnabled: false,
      applicationsEnabled: false,
    });
    expect(warned).toEqual([]);
  });

  it("the default warning writes the variable name and never the value", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      readFeatureFlags({ BOARD_ENABLED: "s3cret-looking-value" });
      expect(spy).toHaveBeenCalledTimes(1);
      const line = String(spy.mock.calls[0]?.[0]);
      expect(line).toContain("BOARD_ENABLED");
      expect(line).not.toContain("s3cret-looking-value");
    } finally {
      spy.mockRestore();
    }
  });

  it("the two flags are independent and each reads only its own variable", () => {
    expect(readFeatureFlags({ BOARD_ENABLED: "true" }, () => {})).toEqual({ boardEnabled: true, applicationsEnabled: false });
    expect(readFeatureFlags({ APPLICATIONS_ENABLED: "true" }, () => {})).toEqual({ boardEnabled: false, applicationsEnabled: true });
  });

  it("reads the environment per call, never at import (a build needs no values)", () => {
    vi.stubEnv("BOARD_ENABLED", "");
    expect(isFeatureEnabled("board")).toBe(false);
    vi.stubEnv("BOARD_ENABLED", "true");
    expect(isFeatureEnabled("board")).toBe(true);
    vi.stubEnv("BOARD_ENABLED", "false");
    expect(isFeatureEnabled("board")).toBe(false);
    vi.unstubAllEnvs();
  });

  it("is never a NEXT_PUBLIC_ variable (it would bake into the browser bundle)", () => {
    const source = readFileSync(join(process.cwd(), "src/config/feature-flags.ts"), "utf8");
    expect(source).not.toMatch(/NEXT_PUBLIC_(BOARD|APPLICATIONS)_ENABLED/);
  });
});

describe("both flag states, every combination (ADR-036 2.3 and 2.5)", () => {
  describe.each(COMBOS)("BOARD_ENABLED=$board APPLICATIONS_ENABLED=$applications", (combo) => {
    const flags = flagsOf(combo);

    it.each(BOARD_PATHS)("board path %s follows the board flag", (path) => {
      expect(isPathEnabled(path, flags)).toBe(combo.board);
    });

    it.each(APPLICATION_PATHS)("application path %s follows the applications flag only", (path) => {
      expect(isPathEnabled(path, flags)).toBe(combo.applications);
    });

    it.each(ALWAYS_ON)("%s is reachable whatever the flags say", (path) => {
      expect(isPathEnabled(path, flags)).toBe(true);
    });
  });

  it("a trailing slash and query-free variants do not escape a flag", () => {
    const off = flagsOf({ board: false, applications: false });
    for (const path of ["/offers/", "/offers/acme-launch/", "/offers/acme-launch/apply/"]) {
      expect(isPathEnabled(path, off), path).toBe(false);
    }
  });

  it("FLAGGED_PATHS contains every surface the ADR names (the list cannot lose one silently)", () => {
    const off = flagsOf({ board: false, applications: false });
    for (const path of [...BOARD_PATHS, ...APPLICATION_PATHS]) expect(isPathEnabled(path, off), path).toBe(false);
    expect(Object.keys(FLAGGED_PATHS).sort()).toEqual(["applications", "board"]);
  });
});

describe("API gate (ADR-036 2.2): same 404 as a missing resource, before anything else", () => {
  it.each(["board", "applications"] as const)("%s: returns null (continue) only when the flag is true", (feature) => {
    const key = feature === "board" ? "BOARD_ENABLED" : "APPLICATIONS_ENABLED";
    expect(featureGate(feature, { [key]: "true" })).toBeNull();
    for (const value of [undefined, "", "false", "TRUE", "1"]) {
      expect(featureGate(feature, { [key]: value })?.status, String(value)).toBe(404);
    }
  });

  it.each(["board", "applications"] as const)("%s: the off response says nothing about a flag, a feature or why", async (feature) => {
    const response = featureGate(feature, {});
    expect(response?.status).toBe(404);
    const text = (await response!.text()).toLowerCase();
    expect(JSON.parse(text).error?.code ?? JSON.parse(text).code).toBe("not_found");
    for (const leak of ["flag", "enabled", "disabled", "board_enabled", "applications_enabled", "feature", "turned off"]) {
      expect(text, leak).not.toContain(leak);
    }
    expect(response!.headers.get("set-cookie")).toBeNull();
  });

  it("the board and applications gates give the same body shape for the same missing thing (no oracle)", async () => {
    const board = await featureGate("board", {})!.json();
    const apps = await featureGate("applications", {})!.json();
    expect(Object.keys(board).sort()).toEqual(Object.keys(apps).sort());
    expect(board.error.code).toBe(apps.error.code);
    expect(board.error.message).toBe(apps.error.message);
  });
});

// ---- Route manifest (ADR-036 5: "the route-manifest test fails if a route under the flagged areas is missing") ----

const ROOT = process.cwd();
function walk(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, found);
    else found.push(full);
  }
  return found;
}
// src/app/(public)/offers/[slug]/page.tsx -> /offers/x ; route groups vanish, [param] becomes a value.
function urlOf(file: string): string {
  const rel = relative(join(ROOT, "src/app"), file).replace(/\\/g, "/").replace(/\/(page|route)\.tsx?$/, "");
  return "/" + rel.split("/").filter((s) => !/^\(.*\)$/.test(s)).map((s) => (/^\[.*\]$/.test(s) ? "x" : s)).join("/");
}
function featureOf(url: string): "board" | "applications" | null {
  if (!isPathEnabled(url, { boardEnabled: true, applicationsEnabled: false })) return "applications";
  if (!isPathEnabled(url, { boardEnabled: false, applicationsEnabled: true })) return "board";
  return null;
}
const appFiles = walk(join(ROOT, "src/app"));
const apiRoutes = appFiles.filter((f) => /\/api\/.*route\.ts$/.test(f.replace(/\\/g, "/")));
const pages = appFiles.filter((f) => /page\.tsx$/.test(f));

describe("route manifest: every flagged API route calls its gate first", () => {
  const flaggedRoutes = apiRoutes.map((file) => ({ file, url: urlOf(file), feature: featureOf(urlOf(file)) })).filter((r) => r.feature);

  it("finds the application API routes the ADR lists (the scan itself is not empty)", () => {
    const urls = flaggedRoutes.map((r) => r.url).sort();
    expect(urls).toEqual(
      expect.arrayContaining(["/api/v1/applications/x/accept", "/api/v1/applications/x/decline", "/api/v1/offers/x/applications"]),
    );
  });

  it.each(flaggedRoutes.map((r) => [r.url, r.file, r.feature] as const))("%s calls featureGate(%s) before touching the request", (_url, file, feature) => {
    const source = readFileSync(file, "utf8");
    const gate = source.indexOf(`featureGate("${feature}")`);
    expect(gate, "route must call its flag gate").toBeGreaterThan(-1);
    // Nothing that reads the request, the route params or the handlers may run before the gate (ADR-036 2.2).
    const firstUse = source.search(/request\.|await context|context\.params|withApplicationHandlers\(|withOfferHandlers\(/);
    expect(firstUse, "the route must use the request or its handlers somewhere").toBeGreaterThan(-1);
    expect(gate, "the gate must come before the first use of the request, params or handlers").toBeLessThan(firstUse);
  });

  it("GET /api/v1/offers (the board list) is gated and POST /api/v1/offers (a founder creating an offer) is not", () => {
    const source = readFileSync(join(ROOT, "src/app/api/v1/offers/route.ts"), "utf8");
    const get = source.slice(source.indexOf("export function GET"), source.indexOf("export function POST"));
    const post = source.slice(source.indexOf("export function POST"));
    expect(get).toContain('featureGate("board")');
    expect(post).not.toContain("featureGate");
  });

  it("publishing an offer is not behind either flag (invite-first needs it with both off)", () => {
    const source = readFileSync(join(ROOT, "src/app/api/v1/offers/[offerRef]/publish/route.ts"), "utf8");
    expect(source).not.toContain("featureGate");
  });
});

describe("surfaces the founder decision hides are guarded (were defect pins before #130)", () => {
  const flaggedPages = pages.map((file) => ({ file, url: urlOf(file), feature: featureOf(urlOf(file)) })).filter((p) => p.feature);

  it("the scan finds the board and apply pages", () => {
    expect(flaggedPages.map((p) => p.url).sort()).toEqual(["/offers", "/offers/x", "/offers/x/apply"]);
  });

  // ADR-036 2.2: the page's default export checks ITS flag and calls notFound() before it awaits anything,
  // so nothing is loaded for a hidden page. The flag must be the right one: board pages by "board", apply by "applications".
  it("every flagged page checks its own flag, and calls notFound, before its first await", () => {
    for (const { file, url, feature } of flaggedPages) {
      const source = readFileSync(file, "utf8");
      const body = source.slice(source.indexOf("export default"));
      const guard = body.search(new RegExp(`if \\(!isFeatureEnabled\\("${feature}"\\)\\) notFound\\(\\)`));
      expect(guard, `${url} has no "${feature}" guard in its default export`).toBeGreaterThan(-1);
      const firstAwait = body.indexOf("await ");
      if (firstAwait !== -1) expect(guard, `${url} awaits before its guard`).toBeLessThan(firstAwait);
    }
  });

  it('the creator tab "Browse" is gone while BOARD_ENABLED is off, and back when it is on; founders are unaffected (ADR-036 2.3)', () => {
    const off = { boardEnabled: false, applicationsEnabled: false };
    const on = { boardEnabled: true, applicationsEnabled: false };
    const hrefs = (role: "creator" | "founder", flags: typeof off) => navItemsFor(role, flags).map((item) => item.href);
    expect(hrefs("creator", off)).not.toContain("/offers");
    expect(hrefs("creator", on)).toContain("/offers");
    expect(hrefs("founder", off)).toEqual(hrefs("founder", on));
    // The shell reads the live flags, not a constant.
    expect(readFileSync(join(ROOT, "src/components/shell/app-shell.tsx"), "utf8")).toMatch(/navItemsFor\(role, readFeatureFlags\(\)\)/);
  });

  it('the marketing "Browse offers" button is shown only when the board flag is on (ADR-036 2.3)', () => {
    const page = readFileSync(join(ROOT, "src/app/(marketing)/page.tsx"), "utf8");
    expect(page).toMatch(/isFeatureEnabled\("board"\) \? \(/);
  });
});
