import { isHttpsUrl } from "@/components/flows/offer-builder/offer-validation";

// Hosts a demo may be embedded from. PRD 7.4.2 says "allowlisted hosts, C-36" and the PRD gives no list, so this is a
// conservative default (the two hosts the PRD names, in their privacy-friendly or plain forms) and an open decision.
// Backend validates the host at publish; this is the second check, at the moment a visitor presses play.
export const DEMO_EMBED_HOSTS: readonly string[] = ["www.youtube-nocookie.com", "www.loom.com"];

export function isAllowedEmbed(url: string): boolean {
  if (!isHttpsUrl(url)) return false;
  return DEMO_EMBED_HOSTS.includes(new URL(url).hostname);
}

// A poster, avatar or screenshot is shown before anything is pressed, so it must come from our own origin: a
// third-party image would be a third-party request before play (PRD 7.4.2, AGENTS.md section 5).
export function isFirstPartyAsset(src: string | null | undefined): src is string {
  if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//")) return false;
  if (/[\\\u0000-\u001f\u007f]/.test(src)) return false;
  return true;
}

// The founder's own site, linked from an ended or paused page. https only, no credentials.
export function isSafeHomeUrl(url: string | null | undefined): url is string {
  return typeof url === "string" && isHttpsUrl(url);
}

export function poweredByHref(code: string): string {
  return `/offers?ref=wrapper_${encodeURIComponent(code)}`;
}

export function initials(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter((part) => part !== "")
    .slice(0, 2)
    .map((part) => [...part][0] ?? "");
  return letters.join("").toUpperCase();
}
