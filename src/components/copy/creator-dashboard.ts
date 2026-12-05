// Creator dashboard copy. Interim home: the frontend lane cannot write src/content.
// FES-001 section 17.2 words "Confirm terms" and the lock note; the rest is "unworded".
export const CREATOR_COPY = {
  "cd.browse": "Browse offers", // unworded here; same label as the empty-state action

  "cd.task.confirm.title": "Confirm the terms with {startup}", // unworded
  // R22 (ADR-023): the creator confirms within 72 hours; the founder's agreement is the published offer.
  "cd.task.confirm.detail": "{startup} agreed to these terms by publishing the offer. Confirm within {hours} hours to start.", // unworded
  "cd.task.confirm.action": "Confirm terms", // FES-001 section 17.2
  "cd.task.invited.title": "{startup} invited you to work together", // unworded
  "cd.task.invited.detail": "Read the terms and accept to start.", // unworded
  "cd.task.invited.action": "Review invitation", // unworded
  "cd.task.deliver.title": "Deliver for {startup}", // unworded
  "cd.task.deliver.detail": "Add your draft link or your post link when it's ready.", // unworded
  "cd.task.deliver.action": "Open deal", // unworded
  "cd.task.paid.title": "Confirm {startup} paid you", // unworded
  "cd.task.paid.detail": "{pay} was marked paid. Confirm once it reaches you, or say if it hasn't.", // unworded
  "cd.task.paid.action": "Confirm payment", // unworded

  "cd.quiet.waiting.one": "Your application is with {startup}. We'll tell you when they reply.", // unworded
  "cd.quiet.waiting.many": "{n} applications are with startups. We'll tell you when they reply.", // unworded
  "cd.quiet.none": "Browse offers to find your next one.", // unworded
} as const;

export type CreatorCopyKey = keyof typeof CREATOR_COPY;
