// Creates a hosted checkout at the payment provider's SANDBOX (founder decision: sandbox only, no
// live keys, no SDK). The host is fixed in code and never read from the environment or a request,
// so no user value can steer this call to another server. Server-side only.
// Request and response shapes are UNVERIFIED against the live sandbox: confirm on the first call.

export const CHECKOUT_API_ORIGIN = "https://sandbox-api.polar.sh";
const TIMEOUT_MS = 8000;

export type CheckoutRequest = { productId: string; passId: string; successUrl: string };
export type CheckoutResult = { checkoutId: string; url: string };

export interface CheckoutClient {
  create(request: CheckoutRequest): Promise<CheckoutResult>;
}

export class CheckoutError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null) {
    super(message);
    this.name = "CheckoutError";
    this.status = status;
  }
}

export function createCheckoutClient(config: { accessToken: string; fetchImpl?: typeof fetch }): CheckoutClient {
  const doFetch = config.fetchImpl ?? fetch;
  return {
    async create(request) {
      let response: Response;
      try {
        response = await doFetch(`${CHECKOUT_API_ORIGIN}/v1/checkouts/`, {
          method: "POST",
          headers: { authorization: `Bearer ${config.accessToken}`, "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({ products: [request.productId], metadata: { pass_id: request.passId }, success_url: request.successUrl }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
          redirect: "error",
        });
      } catch {
        // Never include the error text: it can echo request details.
        throw new CheckoutError("The payment service could not be reached.", null);
      }
      if (!response.ok) throw new CheckoutError("The payment service refused the request.", response.status);
      const body = (await response.json().catch(() => null)) as { id?: unknown; url?: unknown } | null;
      const url = typeof body?.url === "string" ? safeHttps(body.url) : null;
      if (typeof body?.id !== "string" || body.id === "" || url === null) {
        throw new CheckoutError("The payment service sent an unexpected answer.", response.status);
      }
      return { checkoutId: body.id, url };
    },
  };
}

function safeHttps(value: string): string | null {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
