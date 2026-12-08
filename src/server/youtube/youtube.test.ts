import { describe, expect, it, vi } from "vitest";
import { createYoutubeClient } from "@/server/youtube/client";
import { evaluateLive } from "@/server/youtube/evaluate";
import { runLiveChecks } from "@/server/youtube/live-check";
import type { DuePost, DueQuery, LiveCheckRecord, LiveCheckRepository } from "@/server/youtube/repository";
import { youtubeVideoId } from "@/server/youtube/video-id";

const ID = "dQw4w9WgXcQ";

describe("youtubeVideoId", () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`, ID],
    [`https://youtube.com/watch?v=${ID}&t=10s`, ID],
    [`https://m.youtube.com/watch?v=${ID}`, ID],
    [`https://youtu.be/${ID}`, ID],
    [`https://youtu.be/${ID}?si=abc`, ID],
    [`https://www.youtube.com/shorts/${ID}`, ID],
    [`https://www.youtube.com/live/${ID}`, ID],
    [`https://www.youtube.com/embed/${ID}`, ID],
  ])("%s -> id", (url, expected) => expect(youtubeVideoId(url)).toBe(expected));

  it.each([
    "http://www.youtube.com/watch?v=" + ID,
    "https://www.youtube.com/@channel",
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/watch?v=" + ID + "x",
    "https://evil.example.com/watch?v=" + ID,
    "https://youtube.com.evil.example/watch?v=" + ID,
    "https://evil.example.com/youtu.be/" + ID,
    "https://www.youtube.com/watch?v=../../etc",
    "not a url",
    "",
  ])("%s -> null", (url) => expect(youtubeVideoId(url)).toBeNull());
});

describe("evaluateLive", () => {
  const info = { privacyStatus: "public", uploadStatus: "processed", description: "My review. #ad" };

  it("public and processed is live", () => {
    expect(evaluateLive(info, { disclosureRequired: false })).toEqual({ live: true, disclosureFound: null, reason: "public_and_processed" });
  });
  it("private, unlisted and unprocessed are not live", () => {
    expect(evaluateLive({ ...info, privacyStatus: "private" }, { disclosureRequired: false }).reason).toBe("not_public");
    expect(evaluateLive({ ...info, privacyStatus: "unlisted" }, { disclosureRequired: false }).live).toBe(false);
    expect(evaluateLive({ ...info, uploadStatus: "uploaded" }, { disclosureRequired: false }).reason).toBe("not_processed");
  });
  it("not found is not live", () => {
    expect(evaluateLive(null, { disclosureRequired: true })).toEqual({ live: false, disclosureFound: false, reason: "not_found" });
  });
  it("looks for a disclosure only when the offer requires one", () => {
    expect(evaluateLive({ ...info, description: "nothing" }, { disclosureRequired: true }).disclosureFound).toBe(false);
    expect(evaluateLive(info, { disclosureRequired: true }).disclosureFound).toBe(true);
    expect(evaluateLive({ ...info, description: "nothing" }, { disclosureRequired: false }).disclosureFound).toBeNull();
  });
  it("#ad does not match #adventure, but matches #ad. and a later #ad", () => {
    const text = (description: string) => evaluateLive({ ...info, description }, { disclosureRequired: true }).disclosureFound;
    expect(text("a #adventure")).toBe(false);
    expect(text("a #adventure then #ad")).toBe(true);
    expect(text("buy now #ad.")).toBe(true);
    expect(text("Paid partnership with Acme")).toBe(true);
  });
  it("a missing disclosure does not make the post not live", () => {
    expect(evaluateLive({ ...info, description: "" }, { disclosureRequired: true }).live).toBe(true);
  });
});

describe("createYoutubeClient", () => {
  const ok = (items: unknown) => vi.fn(async () => new Response(JSON.stringify({ items }), { status: 200 }));
  const item = { id: ID, status: { privacyStatus: "public", uploadStatus: "processed" }, snippet: { description: "hi" } };

  it("calls only the fixed API host, with the key in a header and the id in the query", async () => {
    const fetchMock = ok([item]);
    const client = createYoutubeClient({ apiKey: "KEY123", fetch: fetchMock as unknown as typeof fetch });
    expect(await client.inspect(ID)).toEqual({ kind: "found", info: { privacyStatus: "public", uploadStatus: "processed", description: "hi" } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.startsWith("https://www.googleapis.com/youtube/v3/videos?")).toBe(true);
    expect(url).toContain(`id=${ID}`);
    expect(url).not.toContain("KEY123");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("KEY123");
    expect(init.redirect).toBe("error");
  });
  it("no item means not_found", async () => {
    expect(await createYoutubeClient({ apiKey: "k", fetch: ok([]) as unknown as typeof fetch }).inspect(ID)).toEqual({ kind: "not_found" });
  });
  it("an HTTP error, a network error and a bad shape are errors, not verdicts", async () => {
    const http = vi.fn(async () => new Response("{}", { status: 403 }));
    expect(await createYoutubeClient({ apiKey: "k", fetch: http as unknown as typeof fetch }).inspect(ID)).toEqual({ kind: "error", reason: "http", status: 403 });
    const net = vi.fn(async () => {
      throw new TypeError("down");
    });
    expect(await createYoutubeClient({ apiKey: "k", fetch: net as unknown as typeof fetch }).inspect(ID)).toEqual({ kind: "error", reason: "network" });
    const html = vi.fn(async () => new Response("<html>", { status: 200 }));
    expect(await createYoutubeClient({ apiKey: "k", fetch: html as unknown as typeof fetch }).inspect(ID)).toEqual({ kind: "error", reason: "shape" });
    expect(await createYoutubeClient({ apiKey: "k", fetch: ok([{ ...item, id: "other-id-xyz" }]) as unknown as typeof fetch }).inspect(ID)).toEqual({ kind: "error", reason: "shape" });
    expect(await createYoutubeClient({ apiKey: "k", fetch: ok([{ id: ID }]) as unknown as typeof fetch }).inspect(ID)).toEqual({ kind: "error", reason: "shape" });
  });
});

class FakeRepo implements LiveCheckRepository {
  records: LiveCheckRecord[] = [];
  queries: DueQuery[] = [];
  constructor(private due: DuePost[]) {}
  async listDue(query: DueQuery) {
    this.queries.push(query);
    return this.due;
  }
  async record(record: LiveCheckRecord) {
    this.records.push(record);
  }
}

describe("runLiveChecks", () => {
  const NOW = new Date("2026-12-10T12:00:00.000Z");
  const run = { deliverableStatuses: ["posted", "fix_requested"], dealStatus: "active", limit: 50, requestId: "req" };
  const post = (n: number, url = `https://youtu.be/${ID}`): DuePost => ({ postId: `p${n}`, deliverableId: `d${n}`, url, disclosureRequired: true });
  const found = (description = "#ad") => ({ kind: "found" as const, info: { privacyStatus: "public", uploadStatus: "processed", description } });

  it("does nothing without an API key (client null): nothing asked, nothing recorded", async () => {
    const repo = new FakeRepo([post(1)]);
    expect(await runLiveChecks({ repo, client: null, now: () => NOW }, run)).toBe(0);
    expect(repo.queries).toEqual([]);
    expect(repo.records).toEqual([]);
  });

  it("asks for posts logged in the last 7 days and not checked in the last 6 hours", async () => {
    const repo = new FakeRepo([]);
    await runLiveChecks({ repo, client: { inspect: async () => found() }, now: () => NOW }, run);
    expect(repo.queries[0]).toMatchObject({ deliverableStatuses: ["posted", "fix_requested"], dealStatus: "active", limit: 50 });
    expect(repo.queries[0]?.postedSince).toEqual(new Date("2026-12-03T12:00:00.000Z"));
    expect(repo.queries[0]?.recheckBefore).toEqual(new Date("2026-12-10T06:00:00.000Z"));
  });

  it("records the verdict and the video id for a live post", async () => {
    const repo = new FakeRepo([post(1)]);
    const inspect = vi.fn(async () => found("review #ad"));
    expect(await runLiveChecks({ repo, client: { inspect }, now: () => NOW }, run)).toBe(1);
    expect(inspect).toHaveBeenCalledWith(ID);
    expect(repo.records).toEqual([{ postId: "p1", deliverableId: "d1", videoId: ID, live: true, disclosureFound: true, reason: "public_and_processed", requestId: "req", checkedAt: NOW }]);
  });

  it("records not_found and not_public as not live", async () => {
    const repo = new FakeRepo([post(1), post(2)]);
    const answers = [{ kind: "not_found" as const }, { kind: "found" as const, info: { privacyStatus: "private", uploadStatus: "processed", description: "" } }];
    await runLiveChecks({ repo, client: { inspect: async () => answers.shift()! }, now: () => NOW }, run);
    expect(repo.records.map((record) => [record.live, record.reason])).toEqual([[false, "not_found"], [false, "not_public"]]);
  });

  it("a link that is not a video is recorded once without calling the API", async () => {
    const repo = new FakeRepo([post(1, "https://www.youtube.com/@channel")]);
    const inspect = vi.fn();
    await runLiveChecks({ repo, client: { inspect }, now: () => NOW }, run);
    expect(inspect).not.toHaveBeenCalled();
    expect(repo.records[0]).toMatchObject({ videoId: "", live: null, reason: "not_a_video_link" });
  });

  it("an HTTP error (quota or key) records it and stops the run; a network error carries on", async () => {
    const repo = new FakeRepo([post(1), post(2), post(3)]);
    const answers = [{ kind: "error" as const, reason: "network" as const }, { kind: "error" as const, reason: "http" as const, status: 403 }, found()];
    const inspect = vi.fn(async () => answers.shift()!);
    expect(await runLiveChecks({ repo, client: { inspect }, now: () => NOW }, run)).toBe(2);
    expect(inspect).toHaveBeenCalledTimes(2);
    expect(repo.records.map((record) => record.reason)).toEqual(["api_network", "api_http"]);
    expect(repo.records.every((record) => record.live === null)).toBe(true);
  });

  it("stops before the next post when told the budget is spent; the posts not reached stay unrecorded", async () => {
    const repo = new FakeRepo([post(1), post(2), post(3), post(4)]);
    const inspect = vi.fn(async () => found());
    let asked = 0;
    const checked = await runLiveChecks({ repo, client: { inspect }, now: () => NOW }, { ...run, shouldStop: () => ++asked > 2 });
    expect(checked).toBe(2);
    expect(inspect).toHaveBeenCalledTimes(2);
    expect(repo.records.map((record) => record.postId)).toEqual(["p1", "p2"]);
  });

  it("does not stop when no stop check is given", async () => {
    const repo = new FakeRepo([post(1), post(2)]);
    expect(await runLiveChecks({ repo, client: { inspect: async () => found() }, now: () => NOW }, run)).toBe(2);
  });
});
