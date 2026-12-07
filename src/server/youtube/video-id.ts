// The video id inside a YouTube link, or null. Pure. Only this 11-character id is ever sent to
// the YouTube API: the creator's URL itself is never fetched, so a link cannot make the server
// call anywhere else (no server-side fetch of a user-supplied URL).
const ID = /^[A-Za-z0-9_-]{11}$/;
const WATCH_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);

export function youtubeVideoId(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  let candidate: string | null = null;
  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (WATCH_HOSTS.has(host)) {
    const [, first, second] = url.pathname.split("/");
    if (first === "watch") candidate = url.searchParams.get("v");
    else if (first === "shorts" || first === "live" || first === "embed") candidate = second ?? null;
  }
  return candidate !== null && ID.test(candidate) ? candidate : null;
}
