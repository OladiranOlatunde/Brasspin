import { z } from "zod";
import { OUTBOX_DAILY_CAP_DEFAULT, OUTBOX_DAILY_CAP_MAX } from "@/config/constants";

// Reads auth settings from the environment on demand. Nothing here runs at import time,
// so `next build` and CI work with no secrets. When AUTH_ENABLED is not "true" no other
// variable is read. Errors name variables only, never their values.

type Source = Record<string, string | undefined>;

export class EnvError extends Error {
  readonly variables: readonly string[];

  constructor(message: string, variables: readonly string[]) {
    super(message);
    this.name = "EnvError";
    this.variables = variables;
  }
}

export type AuthEnv =
  | { enabled: false }
  | {
      enabled: true;
      secret: string;
      resendKey: string;
      emailFrom: string;
      databaseUrl: string;
      appOrigin: string;
    };

const flagSchema = z.enum(["true", "false"]);

const enabledSchema = z.object({
  // Signs and encrypts Auth.js cookies and tokens.
  AUTH_SECRET: z.string().min(32),
  AUTH_RESEND_KEY: z.string().startsWith("re_"),
  // A display name and address, for example: Sender Name <login@mail.example.com>
  AUTH_EMAIL_FROM: z.string().min(3).includes("@"),
  DATABASE_URL: z.url(),
  APP_ORIGIN: z.url(),
});

export type RuntimeEnv = { databaseUrl: string; appOrigin: string };

const runtimeSchema = z.object({ DATABASE_URL: z.url(), APP_ORIGIN: z.url() });

// What the REST API needs whether or not sign-in is on: the database, and the public origin
// used by the same-origin check. Read per request, never at import, so builds need neither.
export function readRuntimeEnv(source: Source = process.env): RuntimeEnv {
  const parsed = runtimeSchema.safeParse({ DATABASE_URL: source.DATABASE_URL, APP_ORIGIN: source.APP_ORIGIN });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  return { databaseUrl: parsed.data.DATABASE_URL, appOrigin: new URL(parsed.data.APP_ORIGIN).origin };
}

export type TrackingEnv = { saltSecret: string };

const trackingSchema = z.object({ TRACKING_SALT_SECRET: z.string().min(32) });

// The secret the daily visitor-hash salt is derived from (PRD 10.8.1 step 3). Read per request,
// never at import. The error names the variable, never its value.
export function readTrackingEnv(source: Source = process.env): TrackingEnv {
  const parsed = trackingSchema.safeParse({ TRACKING_SALT_SECRET: source.TRACKING_SALT_SECRET });
  if (!parsed.success) {
    throw new EnvError("TRACKING_SALT_SECRET is missing or invalid.", ["TRACKING_SALT_SECRET"]);
  }
  return { saltSecret: parsed.data.TRACKING_SALT_SECRET };
}

export function readAuthEnv(source: Source = process.env): AuthEnv {
  const rawFlag = source.AUTH_ENABLED?.trim();
  if (rawFlag === undefined || rawFlag === "") return { enabled: false };

  const flag = flagSchema.safeParse(rawFlag);
  if (!flag.success) {
    throw new EnvError('AUTH_ENABLED must be "true" or "false".', ["AUTH_ENABLED"]);
  }
  if (flag.data === "false") return { enabled: false };

  const parsed = enabledSchema.safeParse({
    AUTH_SECRET: source.AUTH_SECRET,
    AUTH_RESEND_KEY: source.AUTH_RESEND_KEY,
    AUTH_EMAIL_FROM: source.AUTH_EMAIL_FROM,
    DATABASE_URL: source.DATABASE_URL,
    APP_ORIGIN: source.APP_ORIGIN,
  });

  const problems = new Set<string>();
  if (!parsed.success) {
    for (const issue of parsed.error.issues) problems.add(String(issue.path[0]));
  } else if (source.NODE_ENV === "production" && !parsed.data.APP_ORIGIN.startsWith("https://")) {
    problems.add("APP_ORIGIN");
  }
  if (problems.size > 0 || !parsed.success) {
    const names = [...problems];
    throw new EnvError(
      `Auth is enabled but these variables are missing or invalid: ${names.join(", ")}.`,
      names,
    );
  }

  return {
    enabled: true,
    secret: parsed.data.AUTH_SECRET,
    resendKey: parsed.data.AUTH_RESEND_KEY,
    emailFrom: parsed.data.AUTH_EMAIL_FROM,
    databaseUrl: parsed.data.DATABASE_URL,
    appOrigin: new URL(parsed.data.APP_ORIGIN).origin,
  };
}

export type RateLimitEnv = { secret: string; databaseUrl: string };

const rateLimitSchema = z.object({ RATE_LIMIT_SECRET: z.string().min(32), DATABASE_URL: z.url() });

// The secret that keys the rate-limit counters, so a counter row never holds a raw email or
// address (ADR-016). Read per request, never at import. Names the variable, never its value.
export function readRateLimitEnv(source: Source = process.env): RateLimitEnv {
  const parsed = rateLimitSchema.safeParse({ RATE_LIMIT_SECRET: source.RATE_LIMIT_SECRET, DATABASE_URL: source.DATABASE_URL });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  return { secret: parsed.data.RATE_LIMIT_SECRET, databaseUrl: parsed.data.DATABASE_URL };
}

export type TickEnv = { cronSecret: string; databaseUrl: string };

const tickSchema = z.object({ CRON_SECRET: z.string().min(32), DATABASE_URL: z.url() });

// The bearer secret for POST /api/cron/tick (PRD 10.11) and the database. Read per request, never
// at import. Names the variable, never its value.
export function readTickEnv(source: Source = process.env): TickEnv {
  const parsed = tickSchema.safeParse({ CRON_SECRET: source.CRON_SECRET, DATABASE_URL: source.DATABASE_URL });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  return { cronSecret: parsed.data.CRON_SECRET, databaseUrl: parsed.data.DATABASE_URL };
}

export type ReturnToEnv = { secret: string };

const returnToSchema = z.object({ RETURN_TO_SECRET: z.string().min(32) });

// The secret that signs a sign-in return path (R24, ADR-025). Read per request, never at import.
// Names the variable, never its value. A missing secret makes a signed return path fall back to
// the default page rather than to an unchecked URL.
export function readReturnToEnv(source: Source = process.env): ReturnToEnv {
  const parsed = returnToSchema.safeParse({ RETURN_TO_SECRET: source.RETURN_TO_SECRET });
  if (!parsed.success) {
    throw new EnvError("RETURN_TO_SECRET is missing or invalid.", ["RETURN_TO_SECRET"]);
  }
  return { secret: parsed.data.RETURN_TO_SECRET };
}

export type OperatorEnv = { operatorSecret: string; databaseUrl: string };

const operatorSchema = z.object({ OPERATOR_SECRET: z.string().min(32), DATABASE_URL: z.url() });

// The bearer secret for POST /api/v1/operator/passes (the comp pass) and the database. Read per request,
// never at import. Names the variable, never its value. Not the same secret as CRON_SECRET.
export function readOperatorEnv(source: Source = process.env): OperatorEnv {
  const parsed = operatorSchema.safeParse({ OPERATOR_SECRET: source.OPERATOR_SECRET, DATABASE_URL: source.DATABASE_URL });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  return { operatorSecret: parsed.data.OPERATOR_SECRET, databaseUrl: parsed.data.DATABASE_URL };
}

export type InviteEnv = { hashSecret: string; databaseUrl: string };

const inviteSchema = z.object({ INVITE_HASH_SECRET: z.string().min(32), DATABASE_URL: z.url() });

// The key for the invitee-address hash (ADR-038) and the database. Read per request, never at
// import. Names the variable, never its value.
export function readInviteEnv(source: Source = process.env): InviteEnv {
  const parsed = inviteSchema.safeParse({ INVITE_HASH_SECRET: source.INVITE_HASH_SECRET, DATABASE_URL: source.DATABASE_URL });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  return { hashSecret: parsed.data.INVITE_HASH_SECRET, databaseUrl: parsed.data.DATABASE_URL };
}

export type OutboxEnv = {
  databaseUrl: string;
  resendKey: string;
  emailFrom: string;
  appOrigin: string;
  hashSecret: string;
  dailyCap: number;
};

const outboxSchema = z.object({
  DATABASE_URL: z.url(),
  AUTH_RESEND_KEY: z.string().startsWith("re_"),
  AUTH_EMAIL_FROM: z.string().min(3).includes("@"),
  APP_ORIGIN: z.url(),
  INVITE_HASH_SECRET: z.string().min(32),
  // Optional: emails per UTC day. Blank uses OUTBOX_DAILY_CAP_DEFAULT (100, the Resend free plan).
  EMAIL_DAILY_CAP: z.preprocess(
    (value) => (value === undefined || value === "" ? undefined : Number(value)),
    z.number().int().min(1).max(OUTBOX_DAILY_CAP_MAX).default(OUTBOX_DAILY_CAP_DEFAULT),
  ),
});

// What the email outbox sender needs. Read per run, never at import. Names the variable, never its value.
export function readOutboxEnv(source: Source = process.env): OutboxEnv {
  const parsed = outboxSchema.safeParse({
    DATABASE_URL: source.DATABASE_URL,
    AUTH_RESEND_KEY: source.AUTH_RESEND_KEY,
    AUTH_EMAIL_FROM: source.AUTH_EMAIL_FROM,
    APP_ORIGIN: source.APP_ORIGIN,
    INVITE_HASH_SECRET: source.INVITE_HASH_SECRET,
    EMAIL_DAILY_CAP: source.EMAIL_DAILY_CAP,
  });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  const data = parsed.data;
  return {
    databaseUrl: data.DATABASE_URL,
    resendKey: data.AUTH_RESEND_KEY,
    emailFrom: data.AUTH_EMAIL_FROM,
    appOrigin: new URL(data.APP_ORIGIN).origin,
    hashSecret: data.INVITE_HASH_SECRET,
    dailyCap: data.EMAIL_DAILY_CAP,
  };
}

export type CheckoutEnv = { accessToken: string; campaignProductId: string; foundingProductId: string };

const checkoutSchema = z.object({
  POLAR_ACCESS_TOKEN: z.string().min(16),
  POLAR_PRODUCT_CAMPAIGN_ID: z.string().min(1),
  POLAR_PRODUCT_FOUNDING_ID: z.string().min(1),
});

// Creating a pass checkout (ADR-035). Sandbox only: the API host is fixed in code, not read from
// the environment. Read per request, never at import. Names the variable, never its value.
export function readCheckoutEnv(source: Source = process.env): CheckoutEnv {
  const parsed = checkoutSchema.safeParse({
    POLAR_ACCESS_TOKEN: source.POLAR_ACCESS_TOKEN,
    POLAR_PRODUCT_CAMPAIGN_ID: source.POLAR_PRODUCT_CAMPAIGN_ID,
    POLAR_PRODUCT_FOUNDING_ID: source.POLAR_PRODUCT_FOUNDING_ID,
  });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  return {
    accessToken: parsed.data.POLAR_ACCESS_TOKEN,
    campaignProductId: parsed.data.POLAR_PRODUCT_CAMPAIGN_ID,
    foundingProductId: parsed.data.POLAR_PRODUCT_FOUNDING_ID,
  };
}

export type WebhookEnv = { secret: string; databaseUrl: string };

const webhookSchema = z.object({ POLAR_WEBHOOK_SECRET: z.string().min(16), DATABASE_URL: z.url() });

// The secret that signs payment webhooks. Without it the endpoint answers 500 and does nothing.
export function readWebhookEnv(source: Source = process.env): WebhookEnv {
  const parsed = webhookSchema.safeParse({ POLAR_WEBHOOK_SECRET: source.POLAR_WEBHOOK_SECRET, DATABASE_URL: source.DATABASE_URL });
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvError(`These variables are missing or invalid: ${names.join(", ")}.`, names);
  }
  return { secret: parsed.data.POLAR_WEBHOOK_SECRET, databaseUrl: parsed.data.DATABASE_URL };
}

// The YouTube Data API key for the post-live check (founder decision 3). Optional: without it no
// post is checked and every post stays creator-reported. Never logged.
export function readYoutubeApiKey(source: Source = process.env): string | null {
  const key = source.YOUTUBE_API_KEY?.trim();
  return key ? key : null;
}
