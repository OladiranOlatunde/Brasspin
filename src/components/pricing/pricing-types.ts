import type { PassKind } from "@/server/domain/enums";
import type { PassOption } from "@/server/passes/pricing";

export type { PassKind, PassOption };

// What /pricing is told by the server. Every number comes from src/config/constants.ts through passOptions()
// (ADR-035); the screen formats them and never works out a total. Checkout opens only when the seller line and the
// refund terms are approved (D-29, Designer PR 119 section 3), so "ready" carries them and no other state can show a buy button.
export type CheckoutPolicy = { sellerName: string; refundHref: string };

type Common = { options: readonly PassOption[]; maxActiveDealsPerOffer: number; founderSeats: number };

export type PricingView =
  | ({ state: "pilot" } & Common) // purchases are not open: prices shown, no buy button
  | ({ state: "ready"; policy: CheckoutPolicy } & Common)
  | ({ state: "annual_sold_out"; policy: CheckoutPolicy } & Common)
  | ({ state: "owned"; passName: string; remaining: string } & Common)
  | { state: "loading" }
  | { state: "availability_unknown" }
  | { state: "error" }
  | { state: "denied" };

export type CheckoutResult =
  | { ok: true; url: string }
  | { ok: false; reason: "not_open" | "sold_out" | "price_changed" | "sign_in" | "already_open" | "error" };

// POST /api/v1/passes { kind } with an Idempotency-Key answers 201 { pass, checkout_url } (src/server/passes/handlers.ts).
export type StartCheckout = (kind: PassKind) => Promise<CheckoutResult>;
