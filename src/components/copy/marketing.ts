// FES-001 copy, keyed by its IDs. Interim home: the frontend lane cannot write src/content (see PR).
export const MARKETING_COPY = {
  "land.eyebrow": "Paid promotion, without the DMs",
  "land.h1.lead": "Startups post the offer. Creators apply.",
  "land.h1.accent": "Everyone knows the terms.",
  "land.sub":
    "Set your pay, deliverables and dates once. Creators who want it apply, and every campaign ends with a receipt you can both stand behind.",
  "land.cta.founder": "Post an offer",
  "land.cta.creator": "Browse offers",
  "land.microcopy": "No commission. No creator fees.",
  "how.title": "How it works",
  "fork.opt.founder.title": "I'm posting an offer",
  "fork.opt.founder.desc":
    "Find creators for your product. You set the pay and decide who you work with.",
  "fo.welcome.step1": "Tell us about your product",
  "fo.welcome.step2": "Set your pay and what you need",
  "fo.welcome.step3": "Preview it as a creator sees it, then publish",
  "fork.opt.creator.title": "I'm a creator",
  "fork.opt.creator.desc":
    "Get paid to promote products you'd actually use. See the terms before you apply.",
  "cr.welcome.point1": "See the terms first",
  "cr.welcome.point2": "Apply in about a minute",
  "cr.welcome.point3": "Every deal ends with a statement and a receipt",
  "faq.title": "Questions",
  "pw.faq.q1": "What if nobody applies?",
  "pw.faq.a1":
    "If no complete application arrives in 30 days, we extend your listing once, for another 30 days, at no charge. It's an extension, not a refund.",
  "pw.faq.q2": "Do you take a cut of what I pay creators?",
  "pw.faq.a2": "No. You and the creator settle directly. We record the statement and the receipt.",
  "pw.faq.q3": "Can I change my offer after publishing?",
  "pw.faq.a3":
    "Yes, until a creator is accepted. After that, the accepted terms are locked for that deal.",
  "pw.faq.q4": "What do I pay for re-hiring a creator I already worked with?",
  "pw.faq.a4": "Nothing. Re-hiring a past creator is free. A new public listing is $39.",
} as const;

export type MarketingCopyKey = keyof typeof MARKETING_COPY;
