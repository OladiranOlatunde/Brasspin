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
