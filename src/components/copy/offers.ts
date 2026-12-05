// FES-001 section 17.7 copy, keyed by its IDs. Interim home: the frontend lane cannot write src/content (see PR).
// {brand} is filled from BRAND.name; the product name is never typed in copy (AGENTS.md).
// Keys marked "unworded" are labels FES-001 names but does not word.
export const OFFERS_COPY = {
  "of.deal": "The deal",
  "of.paid.how.title": "How you get paid",
  "of.paid.how.body":
    "{startup} pays you directly after the statement. We record it, you both confirm it, and you get a receipt. We don't hold the money.",
  "of.record.title": "{startup}'s record",
  "of.record.empty": "No completed deals yet. This is their first.",
  "record.new": "New to {brand}",
  "of.slots": "{n} of {total} spots left",
  "of.apply": "Apply",
  "of.closed": "This offer is full",
  "of.expired": "This offer has ended",
  "of.perCreator": "per creator", // unworded
  "of.pay": "Pay", // unworded
  "of.deliverables": "Deliverables", // unworded
  "of.rights": "Usage rights", // unworded
  "of.timing": "Payment timing", // unworded
  "of.goal": "Goal", // unworded
  "of.audience": "Who it's for", // unworded
  "of.show": "Must show", // unworded
  "of.avoid": "Must avoid", // unworded
  "of.deliverable.line": "{quantity} × {format}, due {date}", // unworded
  "of.deliverable.line.noDate": "{quantity} × {format}", // unworded
  "of.api.error": "We couldn’t load current offers. Try again.",
  "of.api.retry": "Try again",
  "of.api.timing.unavailable": "Shown in the agreed terms",
  "of.deliverable.line.noDate": "{quantity} × {format}", // unworded
  "of.api.loading": "Loading current offers…",
  "of.api.error": "We couldn’t load current offers. Try again.",
  "of.api.retry": "Try again",
  "of.api.timing.unavailable": "Shown in the agreed terms",
  "of.disclosure": "Posts must say they're paid.", // unworded
  "of.back": "All offers", // unworded
  "of.similar": "Offers that are open now", // unworded
  "of.notfound.title": "We couldn't find that offer", // unworded
  "of.notfound.body": "It may have ended. Browse the offers that are open now.", // unworded
  "of.notfound.action": "Browse offers", // unworded

  "board.hero.title": "Get paid by startups that want you",
  "board.hero.sub": "Every offer shows the pay, the deliverables and the usage rights up front.",
  "board.hero.range": "Offers pay {min} to {max}",
  "board.mock.notice": "Sample offers only. None of these is a real offer.", // unworded
  "board.filters": "Filters", // unworded
  "board.filters.active": "Filters ({n})", // unworded
  "board.filter.format": "Format", // unworded
  "board.filter.pay": "Pay", // unworded
  "board.filter.goal": "Goal", // unworded
  "board.filter.rights": "Usage rights", // unworded
  "board.pay.under": "Under {max}", // unworded
  "board.pay.between": "{min} to {max}", // unworded
  "board.pay.over": "{min} and up", // unworded
  "board.empty.filtered.title": "Nothing matches yet",
  "board.empty.filtered.body": "Try fewer filters.", // FES adds "or set an alert"; alerts are not built
  "board.empty.filtered.action": "Clear filters",
  "board.empty.first.title": "No offers yet", // unworded
  "board.empty.first.body": "New offers appear here as soon as startups publish them.", // unworded
  "board.results": "Offers", // unworded
} as const;

export type OffersCopyKey = keyof typeof OFFERS_COPY;
