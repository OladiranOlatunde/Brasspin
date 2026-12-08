import { BRAND } from "@/config/brand";

export type DigestOffer = { offer: string; summary: string; url: string };
export type EmailInput = { offer: string; creator: string; date: string; count: number; amount: string; product: string; what: string; details: string; url: string; repeatUrl?: string; unsubscribeUrl?: string; contactReason?: string; digestOffers?: readonly DigestOffer[] };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
export function safeUrl(value: string) { const url = new URL(value); if (url.protocol !== "https:" || url.username || url.password) throw new Error("Invalid email action URL"); return url.href; }
export const templates = {
  "E-01": ({ details, url }: EmailInput) => render(`Your ${BRAND.name} sign-in link`, `Works for 15 minutes.`, "Sign in", details, url),
  "E-02": ({ details, url }: EmailInput) => render(`Your offer is live`, `Share this link; creators can apply now.`, "Share this link", details, url),
  "E-03": ({ details, url }: EmailInput) => render(`Finish publishing your offer`, `Your draft is saved.`, "Finish publishing", details, url),
  "E-04": ({ offer, details, url }: EmailInput) => render(`New application for ${offer}`, ``, "Review application", details, url),
  "E-05": ({ offer, details, url }: EmailInput) => render(`You're in: ${offer}`, ``, "View deliverables and dates", details, url),
  "E-06": ({ offer, details, url }: EmailInput) => render(`Update on ${offer}`, `Your application was declined.`, "View offer", details, url),
  "E-07": ({ offer, details, url }: EmailInput) => render(`${offer}: no response yet`, `This founder didn't respond within 7 days.`, "View offer", details, url),
  "E-08": ({ details, url }: EmailInput) => render(`Draft ready to review`, ``, "Review draft", details, url),
  "E-09": ({ offer, date, details, url }: EmailInput) => render(`Due ${date}: ${offer}`, ``, "Open workspace", details, url),
  "E-10": ({ details, url }: EmailInput) => render(`Past due`, ``, "Open workspace", details, url),
  "E-11": ({ creator, count, details, url, repeatUrl }: EmailInput) => render(`${creator}: ${count} signups so far`, ``, "Rebook this creator", details, url, repeatUrl),
  "E-12": ({ offer, details, url }: EmailInput) => render(`Final results for ${offer}`, ``, "View statement", details, url),
  "E-13": ({ offer, details, url }: EmailInput) => render(`Add your views for ${offer}`, ``, "Add views", details, url),
  "E-14": ({ details, url }: EmailInput) => render(`Review the creator's numbers`, `Accept or exclude within 3 days.`, "Review numbers", details, url),
  "E-15": ({ details, url }: EmailInput) => render(`Your statement is ready`, ``, "View statement", details, url),
  "E-16": ({ details, url }: EmailInput) => render(`Payment marked as sent`, `Confirm when it arrives.`, "Confirm receipt", details, url),
  "E-17": ({ details, url }: EmailInput) => render(`Payment due`, ``, "View statement", details, url),
  "E-18": ({ details, url }: EmailInput) => render(`A problem was reported`, `${BRAND.name} doesn't mediate. Please resolve directly.`, "View deal", details, url),
  "E-19": ({ details, url }: EmailInput) => render(`Receipt ready`, ``, "Share receipt", details, url),
  "E-20": ({ details, url }: EmailInput) => render(`Your offer ends soon`, ``, "Run it again", details, url),
  "E-21": ({ details, url }: EmailInput) => render(`We extended your offer free`, `No applications yet. Here's 30 more days.`, "View offer", details, url),
  "E-22": (input: EmailInput) => renderDigest(input),
  "E-23": ({ amount, details, url }: EmailInput) => render(`Bonus reached: ${amount} (provisional)`, ``, "View progress", details, url),
  "E-24": ({ details, url }: EmailInput) => render(`Give feedback (3 taps)`, ``, "Give feedback", details, url),
  "E-25": ({ product, details, url, unsubscribeUrl, contactReason }: EmailInput) => {
    if (!contactReason?.trim()) throw new Error("Contact reason required");
    if (!unsubscribeUrl) throw new Error("One-click contact opt-out URL required");
    return render(`We pre-filled an offer for ${product}`, `Why we contacted you: ${contactReason.trim()}`, "Claim and publish", details, url, undefined, unsubscribeUrl, "Don’t contact me");
  },
  "E-26": ({ date, details, url }: EmailInput) => render(`We lost sight of your Stripe data on ${date}`, ``, "Reconnect", details, url),
  "E-27": ({ creator, details, url }: EmailInput) => render(`Create a code for ${creator} and enter it here`, ``, "Enter code", details, url),
  "E-28": ({ what, details, url }: EmailInput) => render(`Your kit changed: ${what}`, ``, "Open kit", details, url),
  "E-29": ({ creator, details, url }: EmailInput) => render(`${creator} posted. Here is the link and what we will measure.`, ``, "View results", details, url),
};

function renderDigest({ url, unsubscribeUrl, digestOffers, details }: EmailInput) {
  if (!unsubscribeUrl) throw new Error("Digest unsubscribe URL required");
  if (!digestOffers?.length) throw new Error("Digest must include at least one offer");
  const actionUrl = safeUrl(url);
  const optOutUrl = safeUrl(unsubscribeUrl);
  const offers = digestOffers.map(({ offer, summary, url: offerUrl }) => ({ offer, summary, url: safeUrl(offerUrl) }));
  if (/!/.test([details, ...offers.flatMap(({ offer, summary }) => [offer, summary])].join(" "))) throw new Error("Email copy must not contain exclamation marks");
  const textOffers = offers.map(({ offer, summary, url: offerUrl }) => `${offer}\n${summary}\n${offerUrl}`).join("\n\n");
  const htmlOffers = offers.map(({ offer, summary, url: offerUrl }) => `<li><a href="${escapeHtml(offerUrl)}">${escapeHtml(offer)}</a><p>${escapeHtml(summary)}</p></li>`).join("");
  const body = "New paid offers are live this week.";
  return {
    subject: "New paid offers this week",
    text: [body, details, textOffers, `View offers: ${actionUrl}`, `Unsubscribe: ${optOutUrl}`].filter(Boolean).join("\n\n"),
    html: `<p>${escapeHtml(body)}</p><p>${escapeHtml(details)}</p><ul>${htmlOffers}</ul><p><a href="${escapeHtml(actionUrl)}">View offers</a></p><p><a href="${escapeHtml(optOutUrl)}">Unsubscribe</a></p>`,
  };
}

function render(subject: string, body: string, action: string, details: string, url: string, repeatUrl?: string, optOutUrl?: string, optOutLabel?: string) {
  if (subject.length >= 90 || /[\r\n!]/.test(subject) || /!/.test(body + details + action)) throw new Error("Invalid email subject");
  if (optOutLabel && !optOutUrl) throw new Error("Opt-out URL required");
  const optOut = optOutUrl ? safeUrl(optOutUrl) : undefined;
  const href = safeUrl(url);
  const second = repeatUrl ? safeUrl(repeatUrl) : undefined;
  return { subject, text: [body, details, action + ": " + href, second ? "Run it again: " + second : "", optOut ? optOutLabel + ": " + optOut : ""].filter(Boolean).join("\n\n"), html: '<p>' + escapeHtml(body) + '</p><p>' + escapeHtml(details) + '</p><p><a href="' + escapeHtml(href) + '">' + escapeHtml(action) + '</a></p>' + (second ? '<p><a href="' + escapeHtml(second) + '">Run it again</a></p>' : "") + (optOut ? '<p><a href="' + escapeHtml(optOut) + '">' + escapeHtml(optOutLabel ?? "") + '</a></p>' : "") };
}
