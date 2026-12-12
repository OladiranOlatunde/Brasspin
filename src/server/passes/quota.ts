// Deal quota restoration: NOT DECIDED (founder, 5 Dec 2026). This is a documented stub that restores
// nothing, so no code path can silently give a founder deals back.
//
// What is true today (ADR-035 section 2.4 and 2.5):
//  - A Campaign Pass limits deals through the offer's slots. A deal that ends as cancelled,
//    expired_unconfirmed or lapsed frees its slot through the existing slot mechanism, so the founder
//    can invite or accept someone else. That is slot behaviour, not quota restoration, and it is
//    unchanged by this file.
//  - Nothing here refunds a pass, extends a Founding Annual Pass, or adds deals to a Campaign Pass
//    after a dispute, a refund or a failed deal. Those are the decisions still open (OQ-72, OQ-74).
//
// When the founder decides, this is the one place to implement it, with a test per rule.
export type QuotaRestoration = { restored: 0; reason: "not_decided" };

export function restoreDealQuota(): QuotaRestoration {
  return { restored: 0, reason: "not_decided" };
}
