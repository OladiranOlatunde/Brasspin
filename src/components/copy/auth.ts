// FES-001 section 14.3 copy, keyed by its IDs. Interim home: the frontend lane cannot write src/content (see PR).
// {brand} is filled from BRAND.name; the product name is never typed in copy (AGENTS.md).
// Keys marked "unworded" are strings FES-001 names or implies but does not word.
export const AUTH_COPY = {
  "auth.title.apply": "Sign in to apply",
  "auth.title.post": "Sign in to post your offer",
  "auth.title.generic": "Sign in or create your account",
  "auth.email.label": "Email",
  "auth.email.placeholder": "you@company.com",
  "auth.cta": "Email me a link",
  "auth.cta.sending": "Sending…",
  "auth.helper": "No password to remember. We'll send a one-time link.",
  "auth.sent.title": "Check your email",
  "auth.sent.body": "We sent a link to {email}. It works for {minutes} minutes.",
  "auth.sent.open": "Open Mail",
  "auth.sent.resend": "Send it again",
  "auth.sent.resend.wait": "Send again in {seconds} s",
  "auth.sent.wrong": "Wrong email? Change it",
  "auth.sent.tip": "Can't find it? Check spam, or search for \"{brand}\".",
  "auth.err.invalid": "That doesn't look like an email address. Check it and try again.",
  "auth.err.expired": "That link has expired. Enter your email and we'll send a fresh one.",
  "auth.err.used": "That link was already used. Sign in again to get a new one.",
  "auth.err.rate": "Too many tries. Wait a minute, then try again.",
  "auth.err.network": "We couldn't send the link. Check your connection and try again.",
  "auth.err.generic": "We couldn't send the link. Try again in a moment.", // unworded
  "auth.offline.note": "Needs a connection to send the link.", // unworded
  "auth.legal": "By continuing you agree to the Terms and Privacy Policy.",
  "auth.off.title": "Sign-in isn't open yet", // unworded
  "auth.off.body": "We're not letting people sign in just now. You can still browse every offer.", // unworded
  "auth.off.action": "Browse offers", // unworded
} as const;

export type AuthCopyKey = keyof typeof AUTH_COPY;
