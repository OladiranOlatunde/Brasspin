// FES-001 sections 17.2 and 14.5 (C-4) copy, keyed by short IDs. Interim home: the frontend lane cannot write src/content.
// {startup} is the founder's startup name. Keys marked "unworded" are strings FES-001 names or implies but does not word.
// The fields come from the PRD (US-04, ruling R21); FES-001 words and styles them.
export const APPLY_COPY = {
  "ap.back": "Back to the offer", // unworded
  "ap.mock.notice": "Sample offer. Nothing you send here is saved or delivered.", // unworded
  "ap.title": "Apply to {startup}",
  "ap.sub": "They'll see your angle and your profile. Most replies come within a few days.",

  "ap.terms.title": "The terms you'd agree to", // unworded
  "ap.terms.paragraph":
    "{startup} pays you {pay} for {deliverables}. {rights} They pay you directly, {days} days after the statement.", // unworded
  "ap.terms.paragraph.nopay":
    "{startup} asks for {deliverables}. {rights} They pay you directly, {days} days after the statement.", // unworded
  "ap.terms.paragraph.noTiming":
    "{startup} pays you {pay} for {deliverables}. {rights} They pay you directly. Payment timing isn't included in this offer data.", // unworded; API gap is shown rather than guessed
  "ap.terms.paragraph.nopay.noTiming":
    "{startup} asks for {deliverables}. {rights} Payment timing isn't included in this offer data.", // unworded
  "ap.terms.rights.none": "They don't get usage rights.", // unworded
  "ap.terms.rights.repost": "They can repost your content.", // unworded
  "ap.terms.rights.ads": "They can use your content in ads.", // unworded
  // R22 (ADR-023): the published offer is the founder's agreement; the creator confirms within 72 hours.
  "ap.terms.agreed":
    "{startup} agreed to these terms by publishing the offer. If they accept you, you have {hours} hours to confirm them.", // unworded
  "ap.terms.ack": "I've read the terms and I'm happy to work on them.",
  "ap.err.terms": "Tick to confirm you've read the terms.", // unworded

  "ap.name.label": "Your name", // unworded
  "ap.name.helper": "Founders see this name. We never use your email as your name.", // unworded
  "ap.err.name": "Use between {min} and {max} characters, on one line.", // unworded

  "ap.pitch.label": "How would you promote it?",
  "ap.pitch.helper": "One or two sentences. Founders read this first.",
  "ap.err.pitch": "Tell {startup} why you're a fit.", // unworded; FES's "20+ characters" is replaced by the PRD's rule (R21)
  "ap.err.pitch.max": "Keep it to {max} characters or fewer.", // unworded

  "ap.angle.label": "Which angle would you take?", // PRD US-04
  "ap.angle.own": "My own angle",
  "ap.angle.helper": "Choose one of the founder's ideas, or bring your own.", // unworded
  "ap.err.angle": "Choose an angle card or select “My own.”", // unworded

  "ap.platform.label": "Where would you post it?", // unworded
  "ap.platform.helper": "Pick the platform you'd use for this offer.", // unworded
  "ap.platform.youtube": "YouTube", // unworded
  "ap.platform.tiktok": "TikTok", // unworded
  "ap.platform.instagram": "Instagram", // unworded
  "ap.platform.x": "X", // unworded
  "ap.err.platform": "Choose one.",
  "ap.handle.label": "Your channel handle", // PRD US-04
  "ap.handle.helper": "For {platform}. You can include @.", // unworded
  "ap.err.handle": "Enter a handle with 1 to 64 letters, numbers, periods, underscores or hyphens.", // unworded

  "ap.use.label": "Have you used it?",
  "ap.use.helper": "Be honest. Founders value a real answer over a good one.",
  "ap.use.yes": "Used it",
  "ap.use.tried": "Tried the demo",
  "ap.use.no": "Not yet",
  "ap.err.use": "Choose one.",
  "ap.note.label": "Anything to add?", // unworded
  "ap.note.helper": "Optional.", // unworded
  "ap.err.note.max": "Keep it to {max} characters or fewer.", // unworded

  "ap.links.label": "Show your strongest relevant work", // FES-001 says "best"; "strongest" per R23 (ADR-024)
  "ap.links.helper": "Paste a link to a post, video or channel. You can add up to {max}.",
  "ap.links.placeholder": "https://", // unworded
  "ap.links.row": "Link {n}", // unworded
  "ap.links.add": "Add another link", // unworded
  "ap.links.remove": "Remove link {n}", // unworded
  "ap.err.link": "That doesn't look like a link.",

  "ap.deals.label": "How many brand deals do you have going right now?", // unworded; PRD: "Active brand deals right now"
  "ap.deals.helper": "Optional. It's your own count, and it's never used to score you.", // unworded
  "ap.deals.0-2": "0–2",
  "ap.deals.3-5": "3–5",
  "ap.deals.6+": "6+",

  "ap.formats.label": "Formats I produce", // PRD US-04
  "ap.formats.helper": "Optional. Select any that describe your work, or add your own.", // unworded
  "ap.formats.custom": "Add another format", // unworded
  "ap.formats.add": "Add format", // unworded
  "ap.formats.remove": "Remove format {format}", // unworded
  "ap.err.formats": "Use up to 10 different formats, with 1 to 40 characters each.", // unworded
  "ap.countries.label": "Top audience countries", // PRD US-04
  "ap.countries.helper": "Optional. Add up to 3 two-letter country codes, such as US or NG. Self-reported.", // unworded
  "ap.countries.code": "Country code {n}", // unworded
  "ap.countries.add": "Add a country", // unworded
  "ap.countries.remove": "Remove country {n}", // unworded
  "ap.countries.remove.short": "Remove", // unworded
  "ap.err.countries": "Add up to 3 different two-letter country codes.", // unworded

  "ap.compre.label": "In one sentence: what does this product do and who is it for?", // PRD US-04
  "ap.compre.helper": "Optional. Founders see it as you wrote it. It's never scored.", // unworded
  "ap.err.compre.max": "Keep it to {max} characters or fewer.", // unworded

  "ap.adult.ack": "I'm 18 or older.", // unworded; PRD US-04 edge case, terms require 18+
  "ap.err.adult": "You need to be 18 or older to apply.", // unworded

  "ap.cta": "Send application",
  "ap.cta.sending": "Sending…", // unworded
  "ap.offline.blocked": "Needs a connection to send. Your answers are kept.", // unworded
  "ap.err.network": "We couldn't send your application. Check your connection and try again. Your answers are still here.", // unworded
  "ap.err.server": "Something went wrong on our side, and your application wasn't sent. Your answers are still here. Try again.", // unworded
  "ap.err.invalid": "Some answers need another look. They're marked below.", // unworded

  "cr.sent.title": "Application sent",
  "cr.sent.body": "{startup} will see it and reply. Most apps close in {days} days if there's no answer, and we'll tell you either way.",
  "cr.sent.next.title": "While you wait",
  "cr.sent.next3": "Browse more offers",
  "ap.sent.view": "See my applications", // unworded

  "ap.dup.title": "You've already applied", // unworded
  "ap.dup.body": "{startup} can see your application. We'll tell you when they reply.", // unworded
  "ap.dup.sent": "Sent {date}", // unworded
  "ap.dup.angle": "Your answer", // unworded

  // PRD US-04: "This offer just closed. Here are similar offers." Full and ended offers reuse of.closed and of.expired.
  "ap.closed.title": "This offer just closed",
  "ap.closed.body": "Here are similar offers.",
  "ap.closed.kept.title": "Your answer is kept", // unworded
  "ap.closed.kept.body": "Copy it if you want to reuse it on another offer.", // unworded
  "ap.closed.copy": "Copy my answer", // unworded
  "ap.closed.copied": "Copied", // unworded
  "ap.closed.none": "There are no open offers right now. New ones appear on the board as startups publish them.", // unworded
} as const;

export type ApplyCopyKey = keyof typeof APPLY_COPY;
