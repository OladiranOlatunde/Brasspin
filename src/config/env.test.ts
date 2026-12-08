import { describe, expect, it } from "vitest";
import { EnvError, readAuthEnv, readRateLimitEnv, readReturnToEnv, readSystemEnv, readTrackingEnv } from "@/config/env";

const SECRET = "s".repeat(40);
const VALID = {
  AUTH_ENABLED: "true",
  AUTH_SECRET: SECRET,
  AUTH_RESEND_KEY: "re_test_key_123",
  AUTH_EMAIL_FROM: "Login <login@mail.example.com>",
  DATABASE_URL: "postgres://user:pw@db.example.com/app",
  APP_ORIGIN: "https://app.example.com",
};

const catchEnvError = (source: Record<string, string | undefined>) => {
  try {
    readAuthEnv(source);
  } catch (error) {
    return error as EnvError;
  }
  throw new Error("expected readAuthEnv to throw");
};

describe("auth env flag", () => {
  it("is off when AUTH_ENABLED is missing, so a build needs no secrets", () => {
    expect(readAuthEnv({})).toEqual({ enabled: false });
    expect(readAuthEnv({ APP_ORIGIN: "http://localhost:3000" })).toEqual({ enabled: false });
  });

  it("is off for an empty value and for the word false, whatever else is set or missing", () => {
    expect(readAuthEnv({ AUTH_ENABLED: "" })).toEqual({ enabled: false });
    expect(readAuthEnv({ AUTH_ENABLED: "false" })).toEqual({ enabled: false });
    expect(readAuthEnv({ AUTH_ENABLED: "false", AUTH_SECRET: "x" })).toEqual({ enabled: false });
  });

  it("fails loudly on a value that is neither true nor false, instead of silently staying off", () => {
    for (const value of ["yes", "1", "TRUE", "on"]) {
      const error = catchEnvError({ AUTH_ENABLED: value });
      expect(error).toBeInstanceOf(EnvError);
      expect(error.variables).toEqual(["AUTH_ENABLED"]);
    }
  });

  it("returns every setting when enabled and complete", () => {
    expect(readAuthEnv(VALID)).toEqual({
      enabled: true,
      secret: SECRET,
      resendKey: "re_test_key_123",
      emailFrom: "Login <login@mail.example.com>",
      databaseUrl: "postgres://user:pw@db.example.com/app",
      appOrigin: "https://app.example.com",
    });
  });

  it("keeps only the origin of APP_ORIGIN", () => {
    const env = readAuthEnv({ ...VALID, APP_ORIGIN: "https://app.example.com/some/path?x=1" });
    expect(env).toMatchObject({ appOrigin: "https://app.example.com" });
  });

  it("accepts http for local development but not in production", () => {
    const local = { ...VALID, APP_ORIGIN: "http://localhost:3000" };
    expect(readAuthEnv(local)).toMatchObject({ enabled: true, appOrigin: "http://localhost:3000" });
    expect(catchEnvError({ ...local, NODE_ENV: "production" }).variables).toEqual(["APP_ORIGIN"]);
  });
});

describe("auth env when enabled but incomplete", () => {
  it("names every missing variable", () => {
    const error = catchEnvError({ AUTH_ENABLED: "true" });
    expect([...error.variables].sort()).toEqual(
      ["AUTH_EMAIL_FROM", "AUTH_RESEND_KEY", "AUTH_SECRET", "APP_ORIGIN", "DATABASE_URL"].sort(),
    );
    expect(error.message).toContain("AUTH_SECRET");
  });

  it("names only the variable that is wrong", () => {
    expect(catchEnvError({ ...VALID, AUTH_SECRET: "too-short" }).variables).toEqual(["AUTH_SECRET"]);
    expect(catchEnvError({ ...VALID, AUTH_RESEND_KEY: "not-a-resend-key" }).variables).toEqual([
      "AUTH_RESEND_KEY",
    ]);
    expect(catchEnvError({ ...VALID, DATABASE_URL: "not a url" }).variables).toEqual(["DATABASE_URL"]);
    expect(catchEnvError({ ...VALID, AUTH_EMAIL_FROM: "nobody" }).variables).toEqual(["AUTH_EMAIL_FROM"]);
  });

  it("never puts a value in the error message or the variable list", () => {
    const bad = {
      ...VALID,
      AUTH_SECRET: "short-secret-value",
      AUTH_RESEND_KEY: "wrong_key_value_xyz",
      DATABASE_URL: "postgres-not-a-url-with-password-hunter2",
    };
    const error = catchEnvError(bad);
    const exposed = `${error.message} ${error.variables.join(" ")} ${error.stack ?? ""}`;
    for (const value of Object.values(bad)) {
      if (value === "true") continue;
      expect(exposed).not.toContain(value);
    }
    expect(exposed).not.toContain("hunter2");
  });
});

describe("readTrackingEnv", () => {
  it("returns the salt secret", () => {
    expect(readTrackingEnv({ TRACKING_SALT_SECRET: "t".repeat(32) })).toEqual({ saltSecret: "t".repeat(32) });
  });

  it.each([undefined, "", "short", "t".repeat(31)])("rejects %j and names the variable only", (value) => {
    const source = { TRACKING_SALT_SECRET: value };
    try {
      readTrackingEnv(source);
      throw new Error("expected an EnvError");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvError);
      expect((error as EnvError).variables).toEqual(["TRACKING_SALT_SECRET"]);
      expect((error as EnvError).message).not.toContain("short");
    }
  });
});

describe("readRateLimitEnv", () => {
  const valid = { RATE_LIMIT_SECRET: "r".repeat(32), DATABASE_URL: "postgres://user:pw@db.example.com/app" };

  it("returns the counter secret and the database URL", () => {
    expect(readRateLimitEnv(valid)).toEqual({ secret: "r".repeat(32), databaseUrl: valid.DATABASE_URL });
  });

  it("names every missing variable and never a value", () => {
    try {
      readRateLimitEnv({ DATABASE_URL: "postgres://user:hunter2@db.example.com/app" });
      throw new Error("expected an EnvError");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvError);
      expect((error as EnvError).variables).toEqual(["RATE_LIMIT_SECRET"]);
      expect(`${(error as EnvError).message}`).not.toContain("hunter2");
    }
  });

  it("rejects a secret shorter than 32 characters", () => {
    try {
      readRateLimitEnv({ ...valid, RATE_LIMIT_SECRET: "short" });
      throw new Error("expected an EnvError");
    } catch (error) {
      expect((error as EnvError).variables).toEqual(["RATE_LIMIT_SECRET"]);
    }
  });
});

import { readYoutubeApiKey } from "./env";

describe("readYoutubeApiKey", () => {
  it("is null when unset or blank, so no post is checked", () => {
    expect(readYoutubeApiKey({})).toBeNull();
    expect(readYoutubeApiKey({ YOUTUBE_API_KEY: "   " })).toBeNull();
  });
  it("returns the trimmed key", () => {
    expect(readYoutubeApiKey({ YOUTUBE_API_KEY: " abc " })).toBe("abc");
  });
});

describe("readReturnToEnv", () => {
  it("returns the signing secret", () => {
    expect(readReturnToEnv({ RETURN_TO_SECRET: "r".repeat(32) })).toEqual({ secret: "r".repeat(32) });
  });

  it.each([undefined, "", "short", "r".repeat(31)])("rejects %j and names the variable only", (value) => {
    try {
      readReturnToEnv({ RETURN_TO_SECRET: value });
      throw new Error("expected an EnvError");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvError);
      expect((error as EnvError).variables).toEqual(["RETURN_TO_SECRET"]);
      expect((error as EnvError).message).not.toContain("short");
    }
  });
});

describe("readSystemEnv (ADR-042: the bp_system login)", () => {
  const USER_URL = "postgres://bp_app:pw-user@db.example.com:5432/app";
  const SYSTEM_URL = "postgres://bp_system:pw-system@db.example.com:5432/app";

  it("returns the system URL", () => {
    expect(readSystemEnv({ DATABASE_SYSTEM_URL: SYSTEM_URL, DATABASE_URL: USER_URL })).toEqual({ systemDatabaseUrl: SYSTEM_URL });
  });

  it("fails closed when it is unset or empty, in every NODE_ENV, with no fallback to DATABASE_URL", () => {
    for (const nodeEnv of ["production", "development", "test"]) {
      for (const value of [undefined, ""]) {
        const read = () => readSystemEnv({ DATABASE_SYSTEM_URL: value, DATABASE_URL: USER_URL, NODE_ENV: nodeEnv });
        expect(read).toThrow(EnvError);
        try {
          read();
        } catch (error) {
          expect((error as EnvError).variables).toEqual(["DATABASE_SYSTEM_URL"]);
        }
      }
    }
  });

  it("refuses a system URL identical to DATABASE_URL (it would run system work as the user role)", () => {
    expect(() => readSystemEnv({ DATABASE_SYSTEM_URL: USER_URL, DATABASE_URL: USER_URL })).toThrow(/must not be the same/);
  });

  it("names variables only, never a value", () => {
    for (const source of [{ DATABASE_SYSTEM_URL: "not a url pw-system" }, { DATABASE_SYSTEM_URL: USER_URL, DATABASE_URL: USER_URL }]) {
      try {
        readSystemEnv(source);
      } catch (error) {
        expect(String((error as Error).message)).not.toContain("pw-");
        expect(String((error as Error).message)).not.toContain("not a url");
      }
    }
  });
});
