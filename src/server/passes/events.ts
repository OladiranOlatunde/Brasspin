// Reads the few fields the passes service needs from a payment webhook body. Pure. Everything else
// in the body is ignored. Field names follow the provider's order object and are UNVERIFIED until a
// real sandbox delivery is seen; an unreadable event is recorded and answered, never guessed at.

export type PassEvent =
  | { kind: "paid"; orderId: string; checkoutId: string | null; passId: string | null; amountCents: number | null }
  | { kind: "refunded"; orderId: string; checkoutId: string | null; passId: string | null }
  | { kind: "ignored" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (value: unknown): string | null => (typeof value === "string" && value !== "" && value.length <= 200 ? value : null);
const whole = (value: unknown): number | null => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null);

export function parsePassEvent(payload: unknown): PassEvent {
  if (typeof payload !== "object" || payload === null) return { kind: "ignored" };
  const { type, data } = payload as { type?: unknown; data?: unknown };
  if (type !== "order.paid" && type !== "order.refunded") return { kind: "ignored" };
  if (typeof data !== "object" || data === null) return { kind: "ignored" };
  const order = data as Record<string, unknown>;
  const orderId = text(order.id);
  if (orderId === null) return { kind: "ignored" };
  const metadata = typeof order.metadata === "object" && order.metadata !== null ? (order.metadata as Record<string, unknown>) : {};
  const passId = typeof metadata.pass_id === "string" && UUID.test(metadata.pass_id) ? metadata.pass_id : null;
  const checkoutId = text(order.checkout_id);
  if (type === "order.refunded") return { kind: "refunded", orderId, checkoutId, passId };
  // The price before tax: what the pass costs. Tax is the provider's, not ours.
  const amountCents = whole(order.subtotal_amount) ?? whole(order.amount) ?? whole(order.total_amount);
  return { kind: "paid", orderId, checkoutId, passId, amountCents };
}
