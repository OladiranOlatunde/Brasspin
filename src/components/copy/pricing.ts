// /pricing copy, from docs/design/pricing-and-invite.md sections 3 and 7 (Designer PR Designer PR 119, 6 Dec 2026).
// {brand} is filled from BRAND.name. Keys tagged "counsel" wait on O-21 review before they go live; the page only
// shows them once checkout is approved (D-29), so none reaches a visitor while purchases are closed.
export const PRICING_COPY = {
  "pricing.title": "Choose a pass for your creator campaign",
  "pricing.lead": "Invite creators you want to work with. Pay them directly on the terms you agree.",
  "pricing.pilot": "We're preparing a small pilot. Pass purchases are not open yet.",
  "pricing.pilot.back": "Back to home",
  "pricing.legend": "Pass",
  "pricing.campaign.name": "Campaign Pass",
  "pricing.campaign.unit": "USD once",
  "pricing.campaign.detail": "One launch. Up to {max_deals} deals.",
  "pricing.campaign.math": "{per_deal} per deal if you use all {max_deals}.",
  "pricing.campaign.single": "{per_deal} for one deal.",
  "pricing.annual.name": "Founding Annual Pass",
  "pricing.annual.unit": "USD for {months} months",
  "pricing.annual.detail": "Up to {max_active_deals} active deals per offer for {months} months.",
  "pricing.annual.available": "Available to the first {seats} founders.",
  "pricing.annual.seats_left": "{seats_left} of {seats} left.",
  "pricing.annual.math": "At {deals} deals, that's {per_deal} per deal.",
  "pricing.examples.note": "Examples, not forecasts or minimum use.",
  "pricing.separate": "Creator fees are separate. You pay each creator directly.",
  "pricing.disclosure": "The pass covers access to {brand}. Creator fees are separate. You agree the amount with each creator and pay them directly. We do not hold or transfer creator payments.", // counsel O-21
  "pricing.seller": "Sold by {seller}.", // counsel; the seller is the approved display name, never typed here
  "pricing.refund": "See refund terms.", // counsel
  "pricing.tax": "Any applicable tax and the final total are shown before you pay.", // counsel
  "pricing.cta": "Continue to checkout",
  "pricing.cta.loading": "Opening checkout…",
  "pricing.err.none": "Select a pass to continue.",
  "pricing.err.not_open": "Purchases are not open yet.",
  "pricing.err.sold_out": "All founding annual passes have been claimed. Choose another pass.",
  "pricing.err.already_open": "You already have a Founding Annual Pass in progress or active.", // the server's own message
  "pricing.err.sign_in": "Sign in with your founder account to continue.",
  "pricing.err.sign_in.action": "Sign in",
  "pricing.err.price_changed": "The price changed. Review it, then continue.",
  "pricing.err.generic": "We couldn't open checkout. Your details are still here. Try again.",
  "pricing.loading": "Loading passes…",
  "pricing.unknown": "We couldn't check availability.",
  "pricing.unknown.action": "Try again",
  "pricing.sold_out": "All founding annual passes have been claimed.",
  "pricing.owned": "You have {pass_name}. {remaining}",
  "pricing.owned.campaign": "It covers up to {deals} deals.",
  "pricing.owned.annual": "It runs until {date}.",
  "pricing.owned.action": "Go to your offers",
  "pricing.error": "We couldn't load the passes. Try again.",
  "pricing.error.action": "Try again",
  "pricing.offline": "You're offline. Connect to check prices and availability.",
  "pricing.denied": "Sign in with your founder account to continue.",
  "pricing.denied.action": "Sign in",
  "pricing.faq": "Questions about passes",
} as const;

export type PricingCopyKey = keyof typeof PRICING_COPY;
