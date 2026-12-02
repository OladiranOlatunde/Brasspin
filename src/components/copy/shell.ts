// FES-001 copy, keyed by its IDs. Interim home: the frontend lane cannot write src/content (see PR).
// Tab labels are FES-001 section 12.1. Other keys are shell strings FES-001 names but does not word.
export const SHELL_COPY = {
  "nav.label": "Main",
  "nav.skip": "Skip to content",
  "nav.creator.browse": "Browse",
  "nav.creator.deals": "Deals",
  "nav.creator.earnings": "Earnings",
  "nav.creator.profile": "Profile",
  "nav.founder.offers": "Offers",
  "nav.founder.deals": "Deals",
  "nav.founder.results": "Results",
  "nav.founder.settings": "Settings",
  "empty.creator.deals.title": "No deals yet",
  "empty.creator.deals.body": "Apply to an offer and it shows up here with every next step.",
  "empty.creator.deals.action": "Browse offers",
  "empty.creator.earnings.title": "Your first receipt starts here",
  "empty.creator.earnings.body": "When a deal settles, your statement and receipt live here.",
  "empty.creator.earnings.action": "Browse offers",
  "empty.founder.offers.title": "Post your first offer",
  "empty.founder.offers.body": "Set the pay once and let the right creators come to you.",
  "empty.founder.offers.action": "Post an offer",
  "empty.founder.deals.title": "No applications yet",
  "empty.founder.deals.body":
    "Offers get seen most in their first days. Share yours to help it along.",
  "empty.founder.results.title": "Results land here",
  "empty.founder.results.body":
    "Once a creator's post is live and gets views, you'll see what it brought you.",
  "empty.founder.results.action": "Open my offer",
  "offline.banner": "You're offline. You can read what's here. Changes wait until you're back.",
  "error.title": "Something went wrong on our side",
  "error.retry": "Try again",
  "error.home": "Back to home",
  "error.id": "Error ID",
} as const;

export type ShellCopyKey = keyof typeof SHELL_COPY;
