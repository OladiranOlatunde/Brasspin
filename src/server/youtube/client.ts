import type { VideoInfo } from "@/server/youtube/evaluate";

// The one place that calls the official YouTube Data API v3 (`videos.list`, parts `status` and
// `snippet`, 1 quota unit a call). The host is fixed here; only a validated 11-character video id
// is sent. The API key goes in the `x-goog-api-key` header, so it never appears in a URL or a log.

const ENDPOINT = "https://www.googleapis.com/youtube/v3/videos";

export type InspectResult =
  | { kind: "found"; info: VideoInfo }
  | { kind: "not_found" }
  // The API could not be asked or did not answer well (quota, network, bad key). Not a verdict on
  // the post: the caller leaves the post as creator-reported and tries again later.
  | { kind: "error"; reason: "http" | "network" | "shape"; status?: number };

export type YoutubeClient = { inspect: (videoId: string) => Promise<InspectResult> };

export type YoutubeClientDeps = {
  apiKey: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

export function createYoutubeClient(deps: YoutubeClientDeps): YoutubeClient {
  const doFetch = deps.fetch ?? fetch;
  return {
    async inspect(videoId: string): Promise<InspectResult> {
      const url = `${ENDPOINT}?part=status,snippet&id=${encodeURIComponent(videoId)}&maxResults=1`;
      let response: Response;
      try {
        response = await doFetch(url, {
          method: "GET",
          headers: { "x-goog-api-key": deps.apiKey, accept: "application/json" },
          signal: AbortSignal.timeout(deps.timeoutMs ?? 5000),
          redirect: "error",
        });
      } catch {
        return { kind: "error", reason: "network" };
      }
      if (!response.ok) return { kind: "error", reason: "http", status: response.status };
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        return { kind: "error", reason: "shape" };
      }
      const items = (body as { items?: unknown }).items;
      if (!Array.isArray(items)) return { kind: "error", reason: "shape" };
      if (items.length === 0) return { kind: "not_found" };
      const item = items[0] as { id?: unknown; status?: { privacyStatus?: unknown; uploadStatus?: unknown }; snippet?: { description?: unknown } };
      if (item.id !== videoId) return { kind: "error", reason: "shape" };
      const { privacyStatus, uploadStatus } = item.status ?? {};
      const description = item.snippet?.description;
      if (typeof privacyStatus !== "string" || typeof uploadStatus !== "string") return { kind: "error", reason: "shape" };
      return { kind: "found", info: { privacyStatus, uploadStatus, description: typeof description === "string" ? description : "" } };
    },
  };
}
