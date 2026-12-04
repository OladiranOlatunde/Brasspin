import type { CLICK_UA_CLASSES } from "@/server/domain/enums";

// Classifies a link visit (PRD 10.8.1 step 2). Only a `browser` visit can be a unique click;
// `bot` and `preview` are never counted. These lists are a heuristic, not a guarantee: a client
// that lies about itself is classified by what it says. Pure.

export type UaClass = (typeof CLICK_UA_CLASSES)[number];

export type HeaderReader = { get(name: string): string | null };

// Link-preview fetchers: chat apps and social networks that unfurl a shared link.
const PREVIEW_AGENTS =
  /facebookexternalhit|facebot|twitterbot|slackbot|slack-imgproxy|linkedinbot|whatsapp|telegrambot|discordbot|skypeuripreview|redditbot|pinterest|embedly|iframely|vkshare|mastodon|google-pagerenderer|bitlybot|quora link preview/i;

// Crawlers, headless browsers, monitors and scripting libraries.
const BOT_AGENTS =
  /\bbot\b|[a-z]bot\/|adsbot|crawl|spider|slurp|googlebot|bingbot|yandex|baiduspider|duckduckbot|ahrefs|semrush|mj12|petalbot|bytespider|gptbot|claudebot|ccbot|headlesschrome|phantomjs|lighthouse|uptimerobot|pingdom|statuscake|curl\/|wget\/|python-requests|python-urllib|go-http-client|node-fetch|undici|axios\/|java\/|libwww|httpclient/i;

const PREFETCH_HEADERS: ReadonlyArray<[string, RegExp]> = [
  ["purpose", /prefetch|preview/i],
  ["sec-purpose", /prefetch|prerender|preview/i],
  ["x-purpose", /preview|prefetch/i],
  ["x-moz", /prefetch/i],
];

export function classifyVisit(headers: HeaderReader): UaClass {
  for (const [name, pattern] of PREFETCH_HEADERS) {
    const value = headers.get(name);
    if (value !== null && pattern.test(value)) return "preview";
  }
  const agent = headers.get("user-agent")?.trim() ?? "";
  if (agent === "") return "unknown";
  if (PREVIEW_AGENTS.test(agent)) return "preview";
  if (BOT_AGENTS.test(agent)) return "bot";
  return agent.startsWith("Mozilla/") ? "browser" : "unknown";
}
