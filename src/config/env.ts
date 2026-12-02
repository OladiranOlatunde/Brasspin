import { z } from "zod";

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
