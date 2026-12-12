import { describe, expect, it } from "vitest";
import {
  OUTBOX_BACKOFF_BASE_MS,
  OUTBOX_BACKOFF_JITTER,
  OUTBOX_BACKOFF_MAX_MS,
  OUTBOX_DAILY_CAP_DEFAULT,
} from "@/config/constants";
import { EnvError, readOutboxEnv } from "@/config/env";
import { backoffDelayMs, nextUtcDayStart, utcDayStart } from "@/server/outbox/backoff";
import { renderOutboxEmail, RenderError } from "@/server/outbox/render";
import { createResendTransport, TransportError, type ResendLike } from "@/server/outbox/transport";
import { newInviteToken, sealInviteToken } from "@/server/invites/token";

const SECRET = "s".repeat(40);
const CONTEXT = { appOrigin: "https://app.example.com", hashSecret: SECRET };

describe("backoff", () => {
  it("doubles from the base, with the jitter bounds, and stops at the maximum", () => {
    expect(backoffDelayMs(1, 0.5)).toBe(OUTBOX_BACKOFF_BASE_MS);
    expect(backoffDelayMs(2, 0.5)).toBe(OUTBOX_BACKOFF_BASE_MS * 2);
    expect(backoffDelayMs(3, 0.5)).toBe(OUTBOX_BACKOFF_BASE_MS * 4);
    expect(backoffDelayMs(1, 0)).toBe(Math.round(OUTBOX_BACKOFF_BASE_MS * (1 - OUTBOX_BACKOFF_JITTER)));
    expect(backoffDelayMs(1, 0.999999)).toBeLessThanOrEqual(Math.round(OUTBOX_BACKOFF_BASE_MS * (1 + OUTBOX_BACKOFF_JITTER)));
    expect(backoffDelayMs(50, 0.5)).toBe(OUTBOX_BACKOFF_MAX_MS);
    expect(backoffDelayMs(50, 0.999999)).toBeLessThanOrEqual(Math.round(OUTBOX_BACKOFF_MAX_MS * (1 + OUTBOX_BACKOFF_JITTER)));
  });

  it("finds the UTC day boundaries", () => {
    const late = new Date("2026-12-08T23:59:59.999Z");
    expect(utcDayStart(late).toISOString()).toBe("2026-12-08T00:00:00.000Z");
    expect(nextUtcDayStart(late).toISOString()).toBe("2026-12-09T00:00:00.000Z");
  });
});

describe("outbox env", () => {
  const base = {
    DATABASE_URL: "postgres://u:p@localhost:5432/db",
    AUTH_RESEND_KEY: `re_${"k".repeat(20)}`,
    AUTH_EMAIL_FROM: "Sender <login@mail.example.com>",
    APP_ORIGIN: "https://app.example.com",
    INVITE_HASH_SECRET: SECRET,
  };
  it("defaults the daily cap to the Resend free plan and reads an override", () => {
    expect(readOutboxEnv(base).dailyCap).toBe(OUTBOX_DAILY_CAP_DEFAULT);
    expect(readOutboxEnv({ ...base, EMAIL_DAILY_CAP: "" }).dailyCap).toBe(OUTBOX_DAILY_CAP_DEFAULT);
    expect(readOutboxEnv({ ...base, EMAIL_DAILY_CAP: "250" }).dailyCap).toBe(250);
  });
  it("names the variable, not its value, when one is invalid", () => {
    const bad = () => readOutboxEnv({ ...base, EMAIL_DAILY_CAP: "0" });
    expect(bad).toThrow(EnvError);
    try {
      bad();
    } catch (error) {
      expect((error as EnvError).variables).toEqual(["EMAIL_DAILY_CAP"]);
    }
  });
});

describe("render", () => {
  it("renders a catalogue kind", () => {
    const mail = renderOutboxEmail("E-15", { details: "Your statement is ready.", url: "https://app.example.com/s/1" }, CONTEXT);
    expect(mail.subject).toBe("Your statement is ready");
    expect(mail.html).toContain("https://app.example.com/s/1");
  });

  it("renders an invitation with the opened token in the link only", () => {
    const token = newInviteToken();
    const payload = { invite_id: "i", token_sealed: sealInviteToken(SECRET, token), expires_at: "2026-12-15T10:00:00.000Z", startup_name: "Acme <b>", offer_title: "Launch video", founder_note: "Hi & welcome" };
    const mail = renderOutboxEmail("invite.send", payload, CONTEXT);
    expect(mail.text).toContain(`https://app.example.com/invite/${token}`);
    expect(mail.html).toContain("Acme &lt;b&gt;");
    expect(mail.subject).not.toContain(token);
  });

  it("classifies what it cannot render", () => {
    const failure = (template: string, payload: Record<string, unknown>) => {
      try {
        renderOutboxEmail(template, payload, CONTEXT);
      } catch (error) {
        return error instanceof RenderError ? error.failureClass : "other";
      }
      return "none";
    };
    expect(failure("E-99", {})).toBe("unknown_kind");
    expect(failure("toString", {})).toBe("unknown_kind");
    expect(failure("E-15", {})).toBe("render_failed");
    expect(failure("invite.send", {})).toBe("payload_blanked");
    expect(failure("invite.send", { token_sealed: "v1.a.b.c" })).toBe("token_unreadable");
    expect(failure("invite.send", { token_sealed: sealInviteToken("t".repeat(40), newInviteToken()) })).toBe("token_unreadable");
  });
});

describe("Resend adapter (stand-in client, no network)", () => {
  const email = { idempotencyKey: "invite:1:send:1", from: "a@example.com", to: "b@example.com", subject: "s", html: "<p>h</p>", text: "h" };
  const client = (reply: () => ReturnType<ResendLike["emails"]["send"]>): ResendLike & { calls: unknown[] } => {
    const calls: unknown[] = [];
    return { calls, emails: { send: (payload, options) => (calls.push({ payload, options }), reply()) } };
  };
  const kindOf = async (reply: () => ReturnType<ResendLike["emails"]["send"]>, timeoutMs?: number) => {
    try {
      await createResendTransport(client(reply), timeoutMs).send(email);
    } catch (error) {
      return error instanceof TransportError ? `${error.kind}:${error.failureClass}` : "other";
    }
    return "ok";
  };

  it("passes the idempotency key and returns the message id", async () => {
    const stand = client(async () => ({ data: { id: "msg_1" }, error: null }));
    expect(await createResendTransport(stand).send(email)).toEqual({ messageId: "msg_1" });
    expect(stand.calls).toEqual([{ payload: { from: email.from, to: email.to, subject: "s", html: "<p>h</p>", text: "h" }, options: { idempotencyKey: "invite:1:send:1" } }]);
  });

  it("classifies provider errors", async () => {
    const err = (name: string, statusCode: number | null) => async () => ({ data: null, error: { name, statusCode } });
    expect(await kindOf(err("daily_quota_exceeded", 429))).toBe("quota:provider_quota");
    expect(await kindOf(err("rate_limit_exceeded", 429))).toBe("retry:rate_limited");
    expect(await kindOf(err("invalid_api_key", 403))).toBe("retry:provider_auth");
    expect(await kindOf(err("validation_error", 422))).toBe("permanent:provider_rejected");
    expect(await kindOf(err("internal_server_error", 500))).toBe("retry:provider_unavailable");
    expect(await kindOf(async () => { throw new Error("socket hang up to b@example.com"); })).toBe("retry:transport_error");
    expect(await kindOf(() => new Promise(() => undefined), 20)).toBe("retry:timeout");
  });
});
