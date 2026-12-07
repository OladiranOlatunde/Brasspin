import { z } from "zod";
import { EXTENSION_MAX_DAYS } from "@/config/constants";
import { POST_PLATFORMS, type PostPlatform } from "@/server/domain/enums";

// Inputs of the deliverable endpoints (PRD US-06, 10.6.3). Pure.

// "a short note (max 300 chars)" (US-06: Request changes). Also used for a fix request, where the
// PRD gives no limit: the same limit is the default.
export const NOTE_MAX_CHARS = 300;
const URL_MAX_CHARS = 2048;

// Hosts a post may live on, per platform (US-06: "a valid https URL on a supported platform"; PRD
// 10.6.3: "platform host allowlist"). The PRD does not list the hosts; these are each platform's
// public hosts. `other` has no host list (any https host), but the service still requires the
// offer to list the platform, and offers can list only the four social ones, so a post on `other`
// is refused (US-06 edge case: a platform the offer does not list is blocked with an explanation).
const POST_HOSTS: Record<Exclude<PostPlatform, "other">, readonly string[]> = {
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"],
  tiktok: ["tiktok.com", "www.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"],
  instagram: ["instagram.com", "www.instagram.com"],
  x: ["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"],
};

// Private draft links (US-06: "Loom, Google Drive, YouTube unlisted, TikTok draft share").
const DRAFT_HOSTS: readonly string[] = [
  "loom.com",
  "www.loom.com",
  "drive.google.com",
  "docs.google.com",
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "tiktok.com",
  "www.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com",
];

// The URL is stored and shown, never fetched by the server, so there is no server-side request
// to forge (AGENTS.md: no user-supplied URL is fetched without the SSRF design).
function parseHttps(raw: string): URL | null {
  if (raw.length > URL_MAX_CHARS) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "" || url.port !== "") return null;
  if (!url.hostname.includes(".")) return null;
  return url;
}

export function isValidPostUrl(platform: PostPlatform, raw: string): boolean {
  const url = parseHttps(raw);
  if (!url) return false;
  if (platform === "other") return true;
  return POST_HOSTS[platform].includes(url.hostname.toLowerCase());
}

export function isValidDraftUrl(raw: string): boolean {
  const url = parseHttps(raw);
  return url !== null && DRAFT_HOSTS.includes(url.hostname.toLowerCase());
}

const note = z.string().trim().min(1, "Add a short note.").max(NOTE_MAX_CHARS, `Keep the note to ${NOTE_MAX_CHARS} characters.`);

export const draftInputSchema = z.strictObject({
  url: z.string().trim().min(1).max(URL_MAX_CHARS),
});

export const postInputSchema = z.strictObject({
  platform: z.enum(POST_PLATFORMS),
  url: z.string().trim().min(1).max(URL_MAX_CHARS),
  disclosure_attested: z.boolean(),
});

export const changesInputSchema = z.strictObject({ note });
// A fix request may come with or without a note.
export const fixInputSchema = z.strictObject({ note: note.optional() });
// F-45: a whole number of days, 1 up to C-54.
export const extensionInputSchema = z.strictObject({
  days: z.number().int("Use a whole number of days.").min(1, "Ask for at least 1 day.").max(EXTENSION_MAX_DAYS, `You can ask for up to ${EXTENSION_MAX_DAYS} days.`),
});
export const emptyInputSchema = z.strictObject({});

export type ExtensionInput = z.infer<typeof extensionInputSchema>;
export type DraftInput = z.infer<typeof draftInputSchema>;
export type PostInput = z.infer<typeof postInputSchema>;
