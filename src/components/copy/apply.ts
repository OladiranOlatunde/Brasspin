// FES-001 sections 17.2 and 14.5 (C-4) copy, keyed by short IDs. Interim home: the frontend lane cannot write src/content.
// {startup} is the founder's startup name. Keys marked "unworded" are strings FES-001 names or implies but does not word.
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
  "ap.terms.rights.none": "They don't get usage rights.", // unworded
  "ap.terms.rights.repost": "They can repost your content.", // unworded
  "ap.terms.rights.ads": "They can use your content in ads.", // unworded
  "ap.terms.ack": "I've read the terms and I'm happy to work on them.",
  "ap.err.terms": "Tick to confirm you've read the terms.", // unworded

  "ap.angle.label": "How would you promote it?",
  "ap.angle.helper": "One or two sentences. Founders read this first.",
  "ap.err.angle": "Tell {startup} how you'd approach it ({min}+ characters).",
  "ap.err.angle.max": "Keep it to {max} characters or fewer.", // unworded
  "ap.use.label": "Have you used it?",
  "ap.use.helper": "Be honest. Founders value a real answer over a good one.",
  "ap.use.used": "Used it",
  "ap.use.tried": "Tried the demo",
  "ap.use.not_yet": "Not yet",
  "ap.err.use": "Choose one.",
  // FES-001 says "Show your best relevant work". The shared copy test bans "best", so this is reworded (see PR).
  "ap.link.label": "Show your strongest relevant work",
  "ap.link.helper": "Paste one link: a post, video or channel.",
  "ap.link.placeholder": "https://", // unworded
  "ap.err.link": "That doesn't look like a link.",
  "ap.deals.label": "How many brand deals have you done?",
  "ap.deals.helper": "Optional. It's your own count, and it's never used to score you.", // unworded
  "ap.deals.low": "0–2",
  "ap.deals.mid": "3–5",
  "ap.deals.high": "6+",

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
  "ap.dup.angle": "Your angle", // unworded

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
