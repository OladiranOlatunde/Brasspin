import { describe, expect, it } from "vitest";
import { EnvError, readAuthEnv } from "@/config/env";
import { signInAvailability } from "./feature-flags";

const ENABLED = {
  AUTH_ENABLED: "true",
  AUTH_SECRET: "x".repeat(32),
  AUTH_RESEND_KEY: "re_test",
  AUTH_EMAIL_FROM: "Sender <login@mail.example.com>",
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  APP_ORIGIN: "http://localhost:3000",
};

describe("signInAvailability", () => {
  it("is disabled when AUTH_ENABLED is absent, empty or false", () => {
    expect(signInAvailability(() => readAuthEnv({}))).toBe("disabled");
    expect(signInAvailability(() => readAuthEnv({ AUTH_ENABLED: "" }))).toBe("disabled");
    expect(signInAvailability(() => readAuthEnv({ AUTH_ENABLED: "false" }))).toBe("disabled");
  });

  it("is available when the flag is true and the settings are valid", () => {
    expect(signInAvailability(() => readAuthEnv(ENABLED))).toBe("available");
  });

  it("is misconfigured when the flag is true but a setting is missing", () => {
    expect(signInAvailability(() => readAuthEnv({ AUTH_ENABLED: "true" }))).toBe("misconfigured");
    expect(signInAvailability(() => readAuthEnv({ AUTH_ENABLED: "yes" }))).toBe("misconfigured");
  });

  it("does not swallow errors that are not configuration errors", () => {
    const boom = () => {
      throw new TypeError("boom");
    };
    expect(() => signInAvailability(boom)).toThrow(TypeError);
    expect(signInAvailability(() => { throw new EnvError("x", ["AUTH_SECRET"]); })).toBe("misconfigured");
  });
});

import { FLAGGED_PATHS, filterEnabledPaths, isFeatureEnabled, isPathEnabled, readFeatureFlags } from "./feature-flags";

describe("product flags: BOARD_ENABLED and APPLICATIONS_ENABLED", () => {
  it("both default OFF when unset or empty", () => {
    expect(readFeatureFlags({})).toEqual({ boardEnabled: false, applicationsEnabled: false });
    expect(readFeatureFlags({ BOARD_ENABLED: "", APPLICATIONS_ENABLED: "  " })).toEqual({ boardEnabled: false, applicationsEnabled: false });
  });

  it("only the exact text true turns one on, each on its own", () => {
    expect(readFeatureFlags({ BOARD_ENABLED: "true" })).toEqual({ boardEnabled: true, applicationsEnabled: false });
    expect(readFeatureFlags({ APPLICATIONS_ENABLED: " true " })).toEqual({ boardEnabled: false, applicationsEnabled: true });
    expect(readFeatureFlags({ BOARD_ENABLED: "true", APPLICATIONS_ENABLED: "true" })).toEqual({ boardEnabled: true, applicationsEnabled: true });
  });

  it("a bad value leaves the feature off", () => {
    for (const value of ["1", "TRUE", "True", "yes", "on", "false", "tru"]) {
      expect(isFeatureEnabled("board", { BOARD_ENABLED: value })).toBe(false);
      expect(isFeatureEnabled("applications", { APPLICATIONS_ENABLED: value })).toBe(false);
    }
  });

  it("a bad value is reported by name, never by value; empty, true and false are not", () => {
    const warned: string[] = [];
    readFeatureFlags({ BOARD_ENABLED: "yes-please", APPLICATIONS_ENABLED: "" }, (name) => warned.push(name));
    expect(warned).toEqual(["BOARD_ENABLED"]);
    const quiet: string[] = [];
    readFeatureFlags({ BOARD_ENABLED: "true", APPLICATIONS_ENABLED: "false" }, (name) => quiet.push(name));
    expect(quiet).toEqual([]);
  });

  it("reads each flag from its own variable", () => {
    expect(isFeatureEnabled("board", { APPLICATIONS_ENABLED: "true" })).toBe(false);
    expect(isFeatureEnabled("applications", { BOARD_ENABLED: "true" })).toBe(false);
  });

  const off = { boardEnabled: false, applicationsEnabled: false };
  const board = { boardEnabled: true, applicationsEnabled: false };
  const applications = { boardEnabled: false, applicationsEnabled: true };
  const both = { boardEnabled: true, applicationsEnabled: true };

  it("hides the board pages when the board is off, and shows them when it is on", () => {
    for (const path of ["/offers", "/offers/", "/offers/acme-launch"]) {
      expect(isPathEnabled(path, off)).toBe(false);
      expect(isPathEnabled(path, board)).toBe(true);
    }
  });

  it("the apply page follows the applications flag only", () => {
    expect(isPathEnabled("/offers/acme-launch/apply", board)).toBe(false);
    expect(isPathEnabled("/offers/acme-launch/apply", applications)).toBe(true);
    expect(isPathEnabled("/offers/acme-launch/apply", both)).toBe(true);
  });

  it("hides the application API routes when applications are off", () => {
    for (const path of ["/api/v1/offers/abc/applications", "/api/v1/applications/abc/accept", "/api/v1/applications/abc/decline"]) {
      expect(isPathEnabled(path, board)).toBe(false);
      expect(isPathEnabled(path, applications)).toBe(true);
    }
  });

  it("never hides what invite-first and the founder need, under any flags", () => {
    const always = ["/", "/sign-in", "/founder/offers", "/founder/offers/new", "/founder/deals", "/creator/deals", "/try/abc", "/api/v1/offers/abc/publish", "/api/v1/startups/me", "/api/v1/deliverables/abc/posts"];
    for (const flags of [off, board, applications, both]) for (const path of always) expect(isPathEnabled(path, flags), path).toBe(true);
  });

  it("filters nav and sitemap entries, keeping their order", () => {
    const entries = [{ href: "/" }, { href: "/offers" }, { href: "/offers/a" }, { href: "/founder/deals" }];
    expect(filterEnabledPaths(entries, off).map((entry) => entry.href)).toEqual(["/", "/founder/deals"]);
    expect(filterEnabledPaths(entries, board).map((entry) => entry.href)).toEqual(["/", "/offers", "/offers/a", "/founder/deals"]);
  });

  it("lists the paths each flag hides", () => {
    expect(FLAGGED_PATHS.board).toContain("/offers");
    expect(FLAGGED_PATHS.applications).toContain("/offers/*/apply");
  });
});
