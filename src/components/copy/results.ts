// Campaign results copy (FES-001 17.6, S-29). {startup} is the founder's startup name. Keys tagged "unworded" are strings
// FES-001 names or implies but does not word. "Verified" is only ever said for a source the platform can check (PRD 9.3.1).
export const RESULTS_COPY = {
  "res.title": "Results for {startup}", // unworded
  "res.sample": "Sample results only. These figures are illustrative, not verified campaign data.", // unworded
  "res.loading": "Loading your results…", // unworded
  "res.empty.title": "Results appear after the first views.", // FES 17.6
  "res.empty.body": "Check back tomorrow.", // FES 17.6
  "res.empty.email": "The first results email arrives on {date}.", // FES 17.6 (the day), unworded wording
  "res.empty.action": "Open my offer", // FES 12.5 first run
  "res.index.title": "Results live with each offer.", // FES 12.5 first run
  "res.index.body": "Open an offer to see what it brought you.", // FES 12.5 first run
  "res.index.action": "Open my offers", // unworded
  "res.measure.link": "Set up measurement", // unworded
  "res.error.title": "We couldn't load your results.", // unworded
  "res.error.body": "Nothing was changed. Try again.", // unworded
  "res.error.action": "Try again", // unworded
  "res.offline": "You're offline. These figures may be out of date, and you can't mark a winner until you reconnect.", // unworded
  "res.denied.title": "These results are private to the founder who made the offer.", // unworded
  "res.denied.action": "Sign in", // unworded
  "res.expired.title": "This results link has expired.", // unworded
  "res.expired.body": "Ask the founder to share a new one.", // unworded
  "res.cost": "Cost per signup", // spec
  "res.cost.provisional": "Provisional until the window closes.", // unworded
  "res.cost.basis": "From {n} signups.", // unworded
  "res.cost.none": "No signups yet, so there is no cost per signup.", // unworded
  "res.levels": "Six levels of measurement", // existing
  "res.source": "Source", // existing
  "res.lower": "Lower-bound count", // existing
  "res.rate": "Step rate", // existing
  "res.yes": "Yes", // existing
  "res.no": "No", // existing
  "res.level.content": "Content",
  "res.level.engagement": "Engagement",
  "res.level.traffic": "Traffic",
  "res.level.acquisition": "Acquisition",
  "res.level.commercial": "Commercial",
  "res.level.repeatability": "Repeatability",
  "res.count.content": "{n} views", // verified YouTube API only
  "res.count.content.reported": "{n} views, reported by creators", // unworded: never a platform number
  "res.count.engagement": "{n} likes and comments",
  "res.count.engagement.reported": "{n} likes and comments, reported by creators",
  "res.count.traffic": "{n} outbound clicks",
  "res.count.acquisition": "{n} signups",
  "res.count.commercial": "{n} paid customers",
  "res.count.commercial.revenue": "{revenue} net revenue",
  "res.count.none": "No data yet", // unworded
  "res.source.youtube_api": "YouTube API, verified",
  "res.source.pixel": "Pixel, verified",
  "res.source.server_event": "Server event, verified",
  "res.source.stripe": "Stripe, verified",
  "res.source.link_page": "Link page (a lower bound)",
  "res.source.reported": "Reported by creator",
  "res.source.unverified": "Not verified", // unworded: a checkable source the contract did not mark verified
  "res.leak.title": "Leak finder", // existing
  "res.leak.body": "Most people stopped between {from} and {to}.", // FES 17.6
  "res.leak.note": "This is a pattern, not a diagnosis.", // existing wording
  "res.leak.none": "There isn't enough data yet to say where people stopped.", // unworded
  "res.leak.stage.content": "the view",
  "res.leak.stage.engagement": "the like or comment",
  "res.leak.stage.traffic": "the click",
  "res.leak.stage.acquisition": "the sign-up",
  "res.leak.stage.commercial": "the first payment",
  "res.attribution": "Counted from the link page and verified sources. Some browsers limit tracking, so real results can be higher.", // FES rc.attrib
  "res.compare": "Compare creators and angles", // existing
  "res.table.creator": "Creator",
  "res.table.angle": "Angle",
  "res.table.format": "Format",
  "res.table.views": "Views",
  "res.table.clicks": "Clicks",
  "res.table.signups": "Signups",
  "res.table.customers": "Customers",
  "res.table.cost": "Cost per customer",
  "res.table.action": "Actions",
  "res.table.none": "—",
  "res.views.reported": "{n}, reported by creator", // unworded: never a platform number
  "res.views.verified": "{n}, YouTube API", // unworded
  "res.table.caption": "Creators and angles compared", // unworded
  "res.winner": "Mark winner", // FES
  "res.winner.marked": "Winner marked", // existing
  "res.winner.saving": "Saving…", // unworded
  "res.winner.error": "We couldn't save the winner. Try again.", // unworded
  "res.winner.none": "No winner selected", // existing
  "res.usage": "Before you amplify this work, review the usage rights and ad-code on file.", // existing
  "res.notes": "Founder notes for a future rebook (500 characters max). Saved when you mark a winner.", // existing
  "res.record": "Founder record: winner, notes and rebook decision.", // existing
  "res.copy": "Copy results link", // existing
  "res.copied": "Results link copied.", // existing
  "res.rebook": "Rebook {creator}", // FES 17.6
  "res.new": "Post a new offer", // FES 17.6
  "res.halo": "Some viewers search your name instead of clicking.", // existing
} as const;

export type ResultsCopyKey = keyof typeof RESULTS_COPY;
