// Measurement setup copy (FES-001 17.10; PRD S-13, US-08). {brand} is filled from BRAND.name. The snippet carries the public site key only, never a secret.
// Keys tagged "unworded" are strings FES-001 implies but does not word. Founder ruling 3 (7 Dec): the dropped count is visible.
export const INGEST_COPY = {
  "ms.title": "Measurement", // unworded
  "ms.lead": "Add one line to your site so we can count signups. Nothing else is needed for flat-fee offers.", // unworded
  "ms.sample": "Sample measurement screen. Nothing you press here is saved or sent.", // unworded
  "ms.loading": "Loading your measurement setup…", // unworded
  "ms.error.title": "We couldn't load your measurement setup.", // unworded
  "ms.error.body": "Nothing was changed. Try again.", // unworded
  "ms.error.action": "Try again", // unworded
  "ms.offline": "You're offline. This page may be out of date, and you can't check the installation until you reconnect.", // unworded
  "ms.denied.title": "Measurement is for founders.", // unworded
  "ms.denied.action": "Sign in", // unworded
  "ms.state.not_installed": "Not connected", // FES 17.10
  "ms.state.waiting": "Waiting for first event", // FES 17.10
  "ms.state.connected": "Verified", // FES 17.10
  "ms.not_installed.title": "Add the {brand} pixel", // FES 17.10
  "ms.not_installed.body": "Paste this before the closing body tag on your sign-up confirmation page. Then check the installation.", // unworded
  "ms.snippet.label": "Your snippet", // unworded
  "ms.snippet.copy": "Copy snippet", // unworded
  "ms.snippet.copied": "Snippet copied", // unworded
  "ms.snippet.note": "This snippet holds your public site key only. Never paste a signing secret into a page.", // unworded
  "ms.snippet.unavailable": "Your snippet isn't ready yet. Try again in a moment.", // unworded
  "ms.domains": "Allowed domains", // unworded
  "ms.domains.none": "No domain registered yet.", // unworded
  "ms.check.action": "Check installation", // PRD "Verify installation"
  "ms.check.checking": "Checking…", // unworded
  "ms.check.waiting": "Waiting for the first event. This can take a few minutes.", // FES meas.waiting
  "ms.check.fail": "We couldn't see an event yet. Check the setup and try again.", // FES meas.fail
  "ms.check.again": "Check again", // FES 17.10
  "ms.check.seen": "Pixel connected. First event seen {time}.", // PRD US-08
  "ms.check.expired": "That check timed out. Start a new check and open your site again.", // unworded
  "ms.connected.title": "Pixel connected", // PRD US-08
  "ms.connected.first": "First event seen {time}.", // PRD US-08
  "ms.connected.last": "Last event {time}.", // unworded
  "ms.counted": "Events counted", // unworded
  "ms.dropped": "Events not counted", // ruling 3
  "ms.dropped.window": "In the last {days} days.", // unworded
  "ms.dropped.none": "No events were turned away.", // unworded
  "ms.dropped.body": "These events reached us and were refused. They are not in any statement.", // unworded
  "ms.drop.origin_mismatch": "From a site that isn't on your domain list", // PRD US-08 domain check
  "ms.drop.bad_signature": "Signature didn't match", // unworded
  "ms.drop.clock_skew": "Timestamp too far from our clock", // PRD US-08 (5 minutes)
  "ms.drop.rate_limited": "Over the rate limit", // ruling 3
  "ms.drop.too_large": "Message too large", // ruling 3 (64 KB)
  "ms.drop.unknown_site": "Unknown site key", // unworded
  "ms.attribution": "Counted from the link page and verified sources. Some browsers limit tracking, so real results can be higher.", // FES rc.attrib
} as const;

export type IngestCopyKey = keyof typeof INGEST_COPY;
