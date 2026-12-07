import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import SignInPage from "@/app/(flow)/sign-in/page";
import { BRAND } from "@/config/brand";
import { CheckEmailView, type CheckEmailViewProps } from "./check-email-view";
import { SignInForm, type SignInFormProps } from "./sign-in-form";
import { SignInLoading } from "./sign-in-loading";

const AUTH_ON = {
  AUTH_ENABLED: "true",
  AUTH_SECRET: "x".repeat(32),
  AUTH_RESEND_KEY: "re_test",
  AUTH_EMAIL_FROM: "Sender <login@mail.example.com>",
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  APP_ORIGIN: "http://localhost:3000",
};

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function stubEnv(values: Record<string, string>) {
  vi.stubEnv("AUTH_ENABLED", "");
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}

async function page(params: Record<string, string | string[] | undefined> = {}): Promise<string> {
  return render(await SignInPage({ searchParams: Promise.resolve(params) }));
}

afterEach(() => vi.unstubAllEnvs());

describe("sign-in page behind AUTH_ENABLED", () => {
  it("shows a calm unavailable screen when the flag is off, with one way forward", async () => {
    stubEnv({ AUTH_ENABLED: "false", BOARD_ENABLED: "true" });
    const html = await page();
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Sign-in isn&#x27;t open yet");
    expect(html).toContain('href="/offers"');
    expect(html).not.toContain("<form");
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("shows the same screen when the flag is true but the settings are wrong, and names no variable", async () => {
    stubEnv({ AUTH_ENABLED: "true" });
    const html = await page();
    expect(html).toContain("Sign-in isn&#x27;t open yet");
    expect(html).not.toContain("AUTH_SECRET");
    expect(html).not.toContain("<form");
  });

  it("shows the form when sign-in is on: one field, one ink button, helper and legal line", async () => {
    stubEnv(AUTH_ON);
    const html = await page();
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Sign in or create your account");
    expect(count(html, "<form")).toBe(1);
    expect(html).toContain('type="email"');
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain("you@company.com");
    expect(html).toContain("No password to remember. We&#x27;ll send a one-time link.");
    expect(html).toContain("Email me a link");
    expect(html).toContain("By continuing you agree to the Terms and Privacy Policy.");
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("picks the title from the intent and ignores anything else", async () => {
    stubEnv(AUTH_ON);
    expect(await page({ intent: "apply" })).toContain("Sign in to apply");
    expect(await page({ intent: "post" })).toContain("Sign in to post your offer");
    expect(await page({ intent: "<script>" })).toContain("Sign in or create your account");
  });

  it("keeps the offer name and pay in view when coming from an offer", async () => {
    stubEnv(AUTH_ON);
    const html = await page({ intent: "apply", offer: "northwind-notes-launch-video" });
    expect(html).toContain("Northwind Notes");
    expect(html).toContain("$350");
    expect(html).toContain("per creator");
    const unknown = await page({ intent: "apply", offer: "no-such-offer" });
    expect(unknown).not.toContain("per creator");
    const wrongIntent = await page({ intent: "post", offer: "northwind-notes-launch-video" });
    expect(wrongIntent).not.toContain("Northwind Notes");
  });

  it("explains an expired or used link above the form", async () => {
    stubEnv(AUTH_ON);
    expect(await page({ error: "Verification" })).toContain("That link has expired.");
    expect(await page({ error: "used" })).toContain("That link was already used.");
    const quiet = await page({ error: "AccessDenied" });
    expect(quiet).not.toContain("expired");
    expect(quiet).not.toContain("already used");
  });

  it("has a loading skeleton with no spinner", () => {
    const html = render(<SignInLoading />);
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("animate-spin");
  });
});

function formProps(over: Partial<SignInFormProps> = {}): SignInFormProps {
  return {
    title: "Sign in",
    summary: null,
    email: "",
    onEmailChange: () => {},
    onSubmit: () => {},
    submitting: false,
    online: true,
    fieldError: null,
    notice: null,
    ...over,
  };
}

describe("SignInForm states", () => {
  it("idle: enabled field and button", () => {
    const html = render(<SignInForm {...formProps()} />);
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain('aria-busy="true"');
  });

  it("submitting: button busy with 'Sending…', field disabled", () => {
    const html = render(<SignInForm {...formProps({ submitting: true, email: "a@b.co" })} />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Sending…");
    expect(html).toContain('disabled=""');
  });

  it("invalid email: field error with an icon, field marked invalid", () => {
    const html = render(<SignInForm {...formProps({ fieldError: "auth.err.invalid" })} />);
    expect(html).toContain("That doesn&#x27;t look like an email address. Check it and try again.");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain("<svg");
  });

  it.each([
    ["auth.err.network", "We couldn&#x27;t send the link. Check your connection and try again."],
    ["auth.err.rate", "Too many tries. Wait a minute, then try again."],
    ["auth.err.generic", "We couldn&#x27;t send the link. Try again in a moment."],
  ] as const)("failure %s: inline alert with the FES wording", (key, text) => {
    const html = render(<SignInForm {...formProps({ notice: { tone: "error", key } })} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain(text);
  });

  it("offline: button disabled with the reason", () => {
    const html = render(<SignInForm {...formProps({ online: false })} />);
    expect(html).toContain("Needs a connection to send the link.");
    expect(html).toContain('disabled=""');
  });

  it("never types the product name", () => {
    expect(render(<SignInForm {...formProps()} />).toLowerCase()).not.toContain(BRAND.name.toLowerCase());
  });
});

function sentProps(over: Partial<CheckEmailViewProps> = {}): CheckEmailViewProps {
  return {
    email: "ada@example.com",
    secondsUntilResend: 24,
    resending: false,
    online: true,
    notice: null,
    onResend: () => {},
    onChangeEmail: () => {},
    ...over,
  };
}

describe("CheckEmailView (check your email)", () => {
  it("says where the link went and how long it works, from the constant", () => {
    const html = render(<CheckEmailView {...sentProps()} />);
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Check your email");
    expect(html).toContain("<strong");
    expect(html).toContain("ada@example.com");
    expect(html).toContain("It works for 15 minutes.");
  });

  it("offers Open Mail as the only ink button, a counted-down resend, and a way to fix the address", () => {
    const html = render(<CheckEmailView {...sentProps()} />);
    expect(html).toContain('href="mailto:"');
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain("Send again in 24 s");
    expect(html).toContain('disabled=""');
    expect(html).toContain("Wrong email? Change it");
    expect(html).toContain(`search for &quot;${BRAND.name}&quot;`);
  });

  it("enables resend when the countdown reaches zero", () => {
    const html = render(<CheckEmailView {...sentProps({ secondsUntilResend: 0 })} />);
    expect(html).toContain("Send it again");
    expect(html).not.toContain("Send again in");
    expect(html).not.toContain('disabled=""');
  });

  it("resending: busy button", () => {
    const html = render(<CheckEmailView {...sentProps({ secondsUntilResend: 0, resending: true })} />);
    expect(html).toContain('aria-busy="true"');
  });

  it("failed resend: inline alert; the confirmation stays", () => {
    const html = render(<CheckEmailView {...sentProps({ notice: "auth.err.rate" })} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Too many tries.");
    expect(html).toContain("Check your email");
  });

  it("offline: resend disabled with the reason", () => {
    const html = render(<CheckEmailView {...sentProps({ secondsUntilResend: 0, online: false })} />);
    expect(html).toContain("Needs a connection to send the link.");
  });

  it("escapes a hostile address", () => {
    const html = render(<CheckEmailView {...sentProps({ email: "<img src=x onerror=alert(1)>@x.co" })} />);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
