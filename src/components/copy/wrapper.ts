// FES-001 section 17.1 copy for the link page (Launch Wrapper), keyed by short IDs. Interim home: the frontend lane
// cannot write src/content. {brand} is filled from BRAND.name. Keys marked "unworded" are strings FES-001 names
// or implies but does not word. Counsel-sensitive: the disclosure lines (PRD 7.4.8, "never implies an unpaid endorsement").
export const WRAPPER_COPY = {
  "wr.paid": "Paid partnership",
  "wr.verified.youtube": "Verified · YouTube",
  "wr.verified.self": "Self-reported",
  "wr.cta.default": "Try it",
  "wr.cta.unavailable": "Temporarily unavailable",
  "wr.code.label": "Code", // unworded
  "wr.code.copy": "Copy",
  "wr.code.copied": "Copied",
  "wr.disclosure": "Paid partnership between {creator} and {startup}.",
  "wr.powered": "Powered by {brand}",
  "wr.report": "Report this page",
  "wr.sample": "Sample",
  "wr.sample.note": "This is a preview with sample data. It records nothing.", // unworded

  "wr.demo.title": "{creator}'s demo of {startup}", // unworded, the player's accessible name
  "wr.demo.play": "Play demo", // unworded
  "wr.demo.failed": "Video unavailable. Try the link above.",

  "wr.ended.title": "This offer has ended",
  "wr.ended.body": "The partnership with {startup} is over, but you can still visit their site.",
  "wr.ended.action": "Visit {startup}",
  "wr.unknown.title": "We couldn't find that page",
  "wr.unknown.body": "Check the link and try again.", // FES: "...or go to {startup}'s site"; an unknown link has no startup
  "wr.unknown.action": "Browse offers", // unworded
  "wr.paused.title": "This page is paused",
  "wr.paused.body": "Please check back later.",
  "wr.paused.action": "Visit {startup}", // PRD 7.4.8: a paused page offers the founder's homepage
  "wr.revoked.title": "This offer is no longer active", // PRD 7.4.8
  "wr.revoked.body": "The partnership with {startup} has ended.", // unworded
  "wr.revoked.body.nostartup": "This partnership has ended.", // unworded

  "wr.report.title": "What's wrong with this page?", // unworded
  "wr.report.reason.misleading": "It's misleading", // unworded
  "wr.report.reason.spam": "It's spam", // unworded
  "wr.report.reason.unsafe": "The link looks unsafe", // unworded
  "wr.report.reason.other": "Something else", // unworded
  "wr.report.note": "Anything to add? (optional)", // unworded
  "wr.report.send": "Send report", // unworded
} as const;

export type WrapperCopyKey = keyof typeof WRAPPER_COPY;
