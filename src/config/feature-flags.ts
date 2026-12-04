import { EnvError, readAuthEnv } from "@/config/env";

// What the sign-in screens need to know about the existing AUTH_ENABLED flag (src/config/env.ts).
// "disabled" and "misconfigured" both show the same screen; the reason is never shown to a visitor.
export type SignInAvailability = "available" | "disabled" | "misconfigured";

export function signInAvailability(read: typeof readAuthEnv = readAuthEnv): SignInAvailability {
  try {
    return read().enabled ? "available" : "disabled";
  } catch (error) {
    if (error instanceof EnvError) return "misconfigured";
    throw error;
  }
}
