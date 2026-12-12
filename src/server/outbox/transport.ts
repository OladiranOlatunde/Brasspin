import { OUTBOX_TRANSPORT_TIMEOUT_MS } from "@/config/constants";

// The email transport the sender talks to. The real one wraps Resend; tests use a fake. Nothing in
// the sender imports a provider, so no test can reach the network.

export type OutboundEmail = {
  // The outbox row's idempotency key. Resend keeps it for 24 hours and returns the first send's
  // result for a repeat, so a retry after a crash cannot deliver twice inside that window.
  idempotencyKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
};

export interface EmailTransport {
  // Resolves with the provider's message id once the provider has accepted the email. Throws a TransportError otherwise.
  send(email: OutboundEmail): Promise<{ messageId: string }>;
}

// retry: try again later (counts as an attempt). permanent: do not try again. quota: the provider's own
// daily or monthly limit; the row is deferred to the next UTC day and the attempt is not counted.
export type TransportErrorKind = "retry" | "permanent" | "quota";

// failureClass is a short code stored on the row (it must match ^[a-z][a-z0-9_]{0,39}$). It never holds a message.
export class TransportError extends Error {
  constructor(
    readonly kind: TransportErrorKind,
    readonly failureClass: string,
  ) {
    super(failureClass);
    this.name = "TransportError";
  }
}

// The slice of the Resend SDK the adapter uses, so tests can pass a stand-in.
export type ResendLike = {
  emails: {
    send(
      payload: { from: string; to: string; subject: string; html: string; text: string },
      options: { idempotencyKey: string },
    ): Promise<{ data: { id: string } | null; error: { name: string; statusCode: number | null } | null }>;
  };
};

const QUOTA_CODES = new Set(["daily_quota_exceeded", "monthly_quota_exceeded"]);
const AUTH_CODES = new Set(["missing_api_key", "invalid_api_key", "restricted_api_key"]);

function classify(error: { name: string; statusCode: number | null }): TransportError {
  if (QUOTA_CODES.has(error.name)) return new TransportError("quota", "provider_quota");
  if (error.name === "rate_limit_exceeded" || error.statusCode === 429) return new TransportError("retry", "rate_limited");
  // A bad key is our configuration, not this email's fault: keep retrying, never mark the email itself as rejected.
  if (AUTH_CODES.has(error.name)) return new TransportError("retry", "provider_auth");
  // A concurrent identical request: Resend asks for a later retry.
  if (error.name === "concurrent_idempotent_requests") return new TransportError("retry", "provider_busy");
  if (error.statusCode !== null && error.statusCode >= 400 && error.statusCode < 500) return new TransportError("permanent", "provider_rejected");
  return new TransportError("retry", "provider_unavailable");
}

export function createResendTransport(client: ResendLike, timeoutMs: number = OUTBOX_TRANSPORT_TIMEOUT_MS): EmailTransport {
  return {
    async send(email) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TransportError("retry", "timeout")), timeoutMs);
      });
      try {
        const result = await Promise.race([
          client.emails.send(
            { from: email.from, to: email.to, subject: email.subject, html: email.html, text: email.text },
            { idempotencyKey: email.idempotencyKey },
          ),
          timeout,
        ]);
        if (result.error) throw classify(result.error);
        if (!result.data?.id) throw new TransportError("retry", "provider_unavailable");
        return { messageId: result.data.id };
      } catch (error) {
        if (error instanceof TransportError) throw error;
        throw new TransportError("retry", "transport_error");
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
