// Where to send someone after they open the link (FES-001 section 14.3). The value comes from the URL,
// so it is untrusted: only a relative path under a known section is kept. Auth.js checks the origin again.
// FES-001 asks for a signed value; signing needs a server secret, so that part is a backend hand-off (see PR).
const ALLOWED_SECTIONS = ["offers", "founder", "creator", "invite"] as const;
const BASE = "http://return-to.invalid";

export function safeReturnTo(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value === "" || value.length > 300) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;

  const section = url.pathname.split("/")[1] ?? "";
  if (!(ALLOWED_SECTIONS as readonly string[]).includes(section)) return null;
  return `${url.pathname}${url.search}`;
}
