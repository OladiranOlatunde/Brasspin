// Dashboard copy shared by the founder and creator screens. Interim home: the frontend lane cannot write src/content.
// FES-001 section 12.4 words only "Nothing needs you". Every other string is marked "unworded".
export const DASHBOARD_COPY = {
  "dash.mock.notice": "Sample data only. None of this is real.", // unworded
  "dash.next.label": "Next up", // unworded
  "dash.quiet.title": "Nothing needs you",
  "dash.tasks.title": "Also on your list", // unworded
  "dash.tasks.all": "See all", // FES-001 section 12.4 names the link, not its label
  "dash.tasks.more": "{n} more", // unworded
  "dash.due.overdue": "Overdue, was due {date}", // unworded
  "dash.due.today": "Due today", // unworded
  "dash.due.tomorrow": "Due tomorrow", // unworded
  "dash.due.date": "Due {date}", // unworded

  "dash.wait.you": "Waiting on you",
  "dash.wait.them": "Waiting on {name}",
  "dash.updated": "Updated {date}", // unworded

  "dash.app.submitted": "Applied", // unworded
  "dash.app.accepted": "Accepted", // unworded
  "dash.app.declined": "Declined", // unworded, founder's view
  "dash.app.declined.creator": "Not this time", // unworded, creator's view; FES-001 17.2 avoids rejection words
  "dash.app.withdrawn": "Withdrawn", // unworded
  "dash.app.auto_closed": "Closed with no reply", // unworded

  "dash.deal.invited": "Invited", // unworded
  "dash.deal.awaiting_confirmation": "Awaiting confirmation", // unworded
  "dash.deal.active": "In progress", // unworded
  "dash.deal.measuring": "Measuring", // unworded
  "dash.deal.awaiting_founder_review": "Review needed", // unworded
  "dash.deal.statement_issued": "Statement issued", // unworded
  "dash.deal.paid_marked": "Marked paid", // unworded
  "dash.deal.completed": "Completed", // unworded
  "dash.deal.disputed": "Disputed", // unworded
  "dash.deal.cancelled": "Cancelled", // unworded
  "dash.deal.lapsed": "Lapsed", // unworded
  "dash.deal.completed_unacknowledged": "Completed, not confirmed", // unworded
  "dash.deal.expired_unconfirmed": "Terms not confirmed in time", // unworded

} as const;

export type DashboardCopyKey = keyof typeof DASHBOARD_COPY;
