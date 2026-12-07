import { describe, expect, it } from "vitest";
import {
  defaultDestination,
  errorKeyFromParam,
  isPlausibleEmail,
  outcomeOfSignIn,
  parseIntent,
  secondsLeft,
  titleKey,
} from "./auth-logic";

describe("isPlausibleEmail", () => {
  it.each(["a@b.co", " a@b.co ", "first.last+tag@sub.example.com"])("accepts %s", (v) => {
    expect(isPlausibleEmail(v)).toBe(true);
  });
  it.each(["", "   ", "a", "a@b", "a b@c.de", "@b.co", "a@@b.co", `${"a".repeat(250)}@b.co`])("rejects %j", (v) => {
    expect(isPlausibleEmail(v)).toBe(false);
  });
});

describe("intent and title", () => {
  it("maps known intents and falls back to generic", () => {
    expect(titleKey(parseIntent("apply"))).toBe("auth.title.apply");
    expect(titleKey(parseIntent("post"))).toBe("auth.title.post");
    expect(titleKey(parseIntent("admin"))).toBe("auth.title.generic");
    expect(titleKey(parseIntent(["apply", "post"]))).toBe("auth.title.generic");
    expect(titleKey(parseIntent(undefined))).toBe("auth.title.generic");
  });
});

describe("defaultDestination", () => {
  it("sends founders to the builder and everyone else to the board", () => {
    expect(defaultDestination("post", true)).toBe("/founder/offers/new");
    expect(defaultDestination("apply", true)).toBe("/offers");
    expect(defaultDestination("generic", true)).toBe("/offers");
  });

  it("never sends a creator to the board while the board is off", () => {
    expect(defaultDestination("post", false)).toBe("/founder/offers/new");
    expect(defaultDestination("apply", false)).toBe("/creator/deals");
    expect(defaultDestination("generic", false)).toBe("/creator/deals");
  });
});

describe("errorKeyFromParam", () => {
  it("maps link failures and ignores everything else", () => {
    expect(errorKeyFromParam("expired")).toBe("auth.err.expired");
    expect(errorKeyFromParam("Verification")).toBe("auth.err.expired");
    expect(errorKeyFromParam("used")).toBe("auth.err.used");
    expect(errorKeyFromParam("<script>")).toBeNull();
    expect(errorKeyFromParam(undefined)).toBeNull();
  });
});

describe("outcomeOfSignIn", () => {
  it("is sent for a verify-request redirect", () => {
    expect(outcomeOfSignIn(200, { url: "http://x.test/api/v1/auth/verify-request?provider=resend&type=email" })).toBe("sent");
  });
  it("is an error when the redirect carries an error", () => {
    expect(outcomeOfSignIn(200, { url: "http://x.test/api/v1/auth/error?error=AccessDenied" })).toBe("error");
    expect(outcomeOfSignIn(200, { url: "http://x.test/api/v1/auth/verify-request?error=Configuration" })).toBe("error");
  });
  it("is rate for 429 and error for other failures or odd bodies", () => {
    expect(outcomeOfSignIn(429, null)).toBe("rate");
    expect(outcomeOfSignIn(500, { url: "/verify-request" })).toBe("error");
    expect(outcomeOfSignIn(404, null)).toBe("error");
    expect(outcomeOfSignIn(200, null)).toBe("error");
    expect(outcomeOfSignIn(200, { url: 5 })).toBe("error");
    expect(outcomeOfSignIn(200, {})).toBe("error");
  });
});

describe("secondsLeft", () => {
  it("counts up to the next whole second and never goes negative", () => {
    expect(secondsLeft(30_000, 0)).toBe(30);
    expect(secondsLeft(30_000, 29_001)).toBe(1);
    expect(secondsLeft(30_000, 30_000)).toBe(0);
    expect(secondsLeft(30_000, 99_000)).toBe(0);
  });
});
