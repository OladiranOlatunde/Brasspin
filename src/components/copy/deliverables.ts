// Deliverable and evidence copy (PRD US-06, US-09). Interim home: the frontend lane cannot write src/content.
// FES-001 words the deal workspace in general terms (17.3) and none of these strings, so every key is "unworded"
// except where noted. Wording follows the PRD's own phrases where it has them.
export const DELIVERABLES_COPY = {
  "dv.mock.notice": "Sample deal. Nothing you send here is saved or delivered.", // unworded
  "dv.title": "Deliverables", // unworded
  "dv.back": "Back to deliverables", // unworded
  "dv.item": "{format} {n}", // unworded
  "dv.details": "What to deliver", // unworded
  "dv.rule.show": "Must show", // unworded
  "dv.rule.avoid": "Must avoid", // unworded
  "dv.rule.disclosure": "Disclosure", // unworded
  "dv.rule.disclosure.yes": "Your post must say it's paid.", // unworded
  "dv.rule.disclosure.no": "This offer doesn't require a disclosure line.", // unworded
  "dv.rule.link": "Your tracking link", // unworded
  "dv.link.copy": "Copy link", // unworded
  "dv.link.copied": "Copied", // unworded

  "dv.state.pending": "To do", // unworded
  "dv.state.draft_submitted": "Draft sent", // unworded
  "dv.state.changes_requested": "Changes requested", // unworded
  "dv.state.draft_approved": "Draft approved", // unworded
  "dv.state.posted": "Posted", // unworded
  "dv.state.approved": "Approved", // unworded
  "dv.state.fix_requested": "Fix requested", // unworded
  "dv.state.rejected": "Not approved", // unworded
  "dv.state.lapsed": "Lapsed", // unworded

  "dv.action.submit_draft": "Share your draft", // unworded
  "dv.action.log_post": "Add your post link", // unworded
  "dv.action.resubmit_post": "Resubmit your post", // unworded
  "dv.action.add_numbers": "Add your numbers", // unworded
  "dv.action.open": "Open", // unworded

  "dv.task.submit_draft": "Share your draft for {item}", // unworded
  "dv.task.log_post": "Add the post link for {item}", // unworded
  "dv.task.resubmit_post": "Resubmit {item}", // unworded
  "dv.task.add_numbers": "Add your numbers for {item}", // unworded
  "dv.task.add_numbers.detail": "They decide what the statement counts. Numbers you report yourself are labelled that way.", // unworded
  "dv.quiet.body": "Everything is with {startup} or finished.", // unworded

  "dv.wait.draft": "Waiting on {startup} to review your draft.", // unworded
  "dv.wait.post": "Waiting on {startup}. If they do nothing by {date}, it's approved on its own.", // unworded
  "dv.measuring": "Measuring until {date}", // unworded
  "dv.changes.title": "{startup} asked for changes", // unworded
  "dv.fix.title": "{startup} asked for one fix", // unworded
  "dv.fix.deadline": "Resubmit by {date}, or this deliverable is marked not approved.", // unworded, after PRD US-06
  "dv.note.label": "Their note", // unworded
  "dv.done.approved": "Approved. This deliverable counts toward your statement.", // unworded
  "dv.done.rejected": "This deliverable wasn't approved, so it isn't paid. Your base pay is prorated by the deliverables that are approved.", // unworded, after PRD US-06 and 10.7
  "dv.done.lapsed": "This deliverable lapsed because it wasn't delivered in time.", // unworded
  "dv.posts.title": "Your posts", // unworded
  "dv.posts.line": "{platform} · {date}", // unworded
  "dv.draft.link": "Your draft link", // unworded

  "dv.draft.title": "Share your draft", // unworded
  "dv.draft.sub": "Paste a private link to your draft for {item}.", // unworded
  "dv.draft.label": "Draft link", // unworded
  "dv.draft.helper": "An unlisted video or a shared document works: Loom, Google Drive, an unlisted YouTube video or a TikTok draft share.", // unworded, after PRD US-06
  "dv.draft.cta": "Send draft", // unworded
  "dv.draft.done.title": "Draft sent", // unworded
  "dv.draft.done.body": "{startup} has been told. You can post once they approve it.", // unworded

  "dv.post.title": "Add your post link", // unworded
  "dv.post.sub": "Paste the link to your live post for {item}.", // unworded
  "dv.post.link": "Post link", // unworded
  "dv.post.link.placeholder": "https://", // unworded
  "dv.post.platform": "Platform", // unworded
  "dv.post.platform.helper": "This offer accepts {list}.", // unworded
  "dv.post.disclosure": "My post clearly discloses this is paid (e.g. #ad)", // PRD US-06
  "dv.post.cta": "Log my post", // unworded
  "dv.post.cta.cross": "Add this post", // unworded
  "dv.post.cross": "Add a post on another platform", // unworded
  "dv.post.done.title": "Post logged", // unworded
  "dv.post.done.body": "Your measurement window has started. {startup} has {days} days to approve it, or it's approved on its own.", // unworded, after PRD US-06

  "dv.platform.youtube": "YouTube", // unworded
  "dv.platform.tiktok": "TikTok", // unworded
  "dv.platform.instagram": "Instagram", // unworded
  "dv.platform.x": "X", // unworded
  "dv.platform.other": "Another site", // unworded

  "dv.err.link": "That doesn't look like a link.",
  "dv.err.link.dupe": "You've already added that link.", // unworded
  "dv.err.platform.choose": "Choose one.",
  "dv.err.platform.unlisted": "This offer doesn't list that platform. Pick one it accepts.", // unworded, PRD US-06 edge case
  "dv.err.platform.mismatch": "That link isn't on the platform you chose.", // unworded
  "dv.err.disclosure": "Tick to confirm your post says it's paid.", // unworded

  "dv.ev.title": "Your numbers for {item}", // unworded
  "dv.ev.label.live": "Live on YouTube, checked {date}", // unworded, founder decision 3 (5 Dec)
  "dv.ev.label.reported": "Reported by creator", // unworded
  "dv.ev.label.pending": "YouTube check pending", // docs/design/pricing-and-invite.md section 7 (evidence.youtube.pending)
  "dv.ev.label.not_live": "Not live on YouTube, checked {date}", // unworded: the design spec words no not-live verdict
  "dv.ev.label.unchecked": "We couldn't check this post on YouTube.", // docs/design/pricing-and-invite.md section 7 (evidence.youtube.failed)
  "dv.ev.other.note": "Creator-reported. We have not independently checked whether this post is live.", // docs/design/pricing-and-invite.md section 7 (evidence.other)
  "dv.founder.back": "Back to deals", // unworded
  "dv.founder.due": "Due {date}", // unworded
  "dv.founder.posts.title": "Posts", // unworded
  "dv.founder.posts.empty": "No post has been logged yet.", // unworded
  "dv.founder.posts.posted": "Posted {date}", // unworded
  "dv.founder.posts.open": "Open this post", // unworded
  "dv.founder.review": "Review the reported numbers", // unworded
  "dv.ev.views.line": "{views} views", // unworded
  "dv.ev.window_open": "We measure until {date}. Numbers appear here when the window ends.", // unworded
  "dv.ev.api_live": "We checked that this post is live on YouTube. We don't read view counts.", // unworded
  "dv.ev.api_unchecked": "We have no automatic check for this post, so it counts as reported by you.", // unworded
  "dv.ev.api_retrying": "We couldn't read the views yet. We'll keep trying every hour for {hours} hours. After that you can add your own numbers.", // unworded, after PRD US-09
  "dv.ev.creator_may_add": "We couldn't read the views from the platform. You can add your own numbers instead.", // unworded
  "dv.ev.needs_creator_numbers": "{platform} doesn't share views with us. Enter yours and add up to {max} screenshots.", // unworded
  "dv.ev.private_video": "This video isn't publicly visible, so we can't read it. Enter your views and add screenshots as evidence.", // unworded
  "dv.ev.creator_submitted": "Sent. {startup} has {days} days to accept or exclude them. If they do nothing, your statement is issued without them.", // unworded, after PRD US-09
  "dv.ev.views.label": "Views", // unworded
  "dv.ev.views.helper": "The number you see on the platform. Whole numbers only.", // unworded
  "dv.ev.files.label": "Screenshots", // unworded
  "dv.ev.files.helper": "Optional. Up to {max}. PNG, JPEG or WebP, {mb} MB each.", // unworded, C-19
  "dv.ev.files.remove": "Remove {name}", // unworded, the accessible name
  "dv.ev.files.remove.short": "Remove", // unworded
  "dv.ev.files.count": "{n} of {max} screenshots sent", // unworded
  "dv.review.title": "Review creator-reported numbers", // unworded, PRD E-14
  "dv.review.decision.label": "Decision", // unworded
  "dv.review.views.unit": "views", // unworded
  "dv.review.files.count": "{count} screenshots submitted", // unworded
  "dv.review.deadline": "Decide by {date}. If you do nothing, the statement is issued without these numbers.", // unworded, PRD US-09
  "dv.review.accept": "Accept numbers",
  "dv.review.exclude": "Exclude numbers",
  "dv.review.submit": "Record decision",
  "dv.review.done.accepted": "Numbers accepted. They can be included in the statement.", // unworded
  "dv.review.done.excluded": "Numbers excluded. The statement will show what they would add if accepted.", // unworded, PRD US-09
  "dv.review.expired": "The 3-day review window has ended. These numbers are excluded from the statement.", // unworded, PRD EC-19
  "dv.ev.done.title": "Numbers sent", // unworded
  "dv.ev.cta": "Send numbers", // unworded
  "dv.err.views": "Enter a whole number, like 12430.", // unworded
  "dv.err.files.max": "You can add up to {max} screenshots.", // unworded
  "dv.err.files.type": "{name} isn't a PNG, JPEG or WebP image.", // unworded
  "dv.err.files.size": "{name} is over {mb} MB.", // unworded
  "dv.err.files.empty": "{name} is empty.", // unworded

  "dv.cta.sending": "Sending…", // unworded
  "dv.offline": "Needs a connection to send. Your answers are kept.", // unworded
  "dv.err.network": "We couldn't send that. Check your connection and try again. Your answers are still here.", // unworded
  "dv.err.server": "Something went wrong on our side, and nothing was sent. Your answers are still here. Try again.", // unworded
  "dv.err.invalid": "Some answers need another look. They're marked below.", // unworded
  "dv.locked.title": "This deliverable changed", // unworded
  "dv.locked.body": "It moved on while you were working, so nothing was sent. Open it again to see where it stands.", // unworded
  "dv.notfound.title": "We couldn't find that deliverable", // unworded
  "dv.notfound.body": "It may belong to another deal.", // unworded
} as const;

export type DeliverablesCopyKey = keyof typeof DELIVERABLES_COPY;
