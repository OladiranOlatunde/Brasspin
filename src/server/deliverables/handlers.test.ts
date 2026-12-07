import { beforeEach, describe, expect, it } from "vitest";
import { FakeDeliverableRepository } from "@/server/deliverables/fake-repository.test-utils";
import { createDeliverableHandlers } from "@/server/deliverables/handlers";
import { createDeliverableService } from "@/server/deliverables/service";
import type { DeliverableContext } from "@/server/deliverables/repository";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";

const ORIGIN = "https://app.example.com";
const CREATOR = "44444444-4444-4444-8444-444444444444";
const FOUNDER = "11111111-1111-4111-8111-111111111111";
const STRANGER = "99999999-9999-4999-8999-999999999990";
const D = "88888888-8888-4888-8888-888888888888";
const NOW = new Date("2026-12-10T12:00:00.000Z");

let repo: FakeDeliverableRepository;
let signedIn: string | null;
let counter: number;

const context = (overrides: Partial<DeliverableContext> = {}): DeliverableContext => ({
  deliverableId: D,
  dealId: "77777777-7777-4777-8777-777777777777",
  status: "pending",
  dueAt: new Date("2026-12-20T00:00:00.000Z"),
  draftUrl: null,
  firstPostedAt: null,
  fixRequestedAt: null,
  dealStatus: "active",
  creatorUserId: CREATOR,
  founderUserId: FOUNDER,
  requireDraftLink: false,
  disclosureRequired: true,
  offerPlatforms: ["youtube", "tiktok"],
  ...overrides,
});

function build() {
  return createDeliverableHandlers({
    service: createDeliverableService({
      repo,
      now: () => NOW,
      newId: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`,
    }),
    getUserId: async () => signedIn,
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store: new FakeIdempotencyStore(), now: () => NOW, onHousekeepingError: () => {} }),
  });
}

const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/v1/deliverables/${D}/${path}`, {
    method: "POST",
    headers: { origin: ORIGIN, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const postBody = (change: Record<string, unknown> = {}) => ({
  platform: "youtube",
  url: "https://www.youtube.com/watch?v=abc123",
  disclosure_attested: true,
  ...change,
});

beforeEach(() => {
  repo = new FakeDeliverableRepository();
  repo.add(context());
  signedIn = CREATOR;
  counter = 0;
});

describe("log the live post", () => {
  it("posts from pending: 201, status posted, first_posted_at set, one post, an audit row", async () => {
    const response = await build().logPost(post("posts", postBody()), D);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ deliverable_id: D, status: "posted", owner_verified: false });
    const row = repo.deliverables.get(D);
    expect(row?.status).toBe("posted");
    expect(row?.firstPostedAt).toEqual(NOW);
    expect(repo.posts.get(D)).toHaveLength(1);
    expect(repo.audit.map((entry) => entry.action)).toEqual(["deliverable.log_post"]);
  });

  it("posts from draft_approved too", async () => {
    repo.add(context({ status: "draft_approved" }));
    expect((await build().logPost(post("posts", postBody()), D)).status).toBe(201);
  });

  it("a cross-post on another platform is added to the same deliverable and keeps first_posted_at", async () => {
    const handlers = build();
    await handlers.logPost(post("posts", postBody()), D);
    const first = repo.deliverables.get(D)?.firstPostedAt;
    const response = await handlers.logPost(post("posts", postBody({ platform: "tiktok", url: "https://www.tiktok.com/@a/video/1" })), D);
    expect(response.status).toBe(201);
    expect(repo.posts.get(D)).toHaveLength(2);
    expect(repo.deliverables.get(D)?.firstPostedAt).toEqual(first);
    expect(repo.deliverables.get(D)?.status).toBe("posted");
  });

  it("the same URL twice is a 409 and writes nothing more", async () => {
    const handlers = build();
    await handlers.logPost(post("posts", postBody()), D);
    const again = await handlers.logPost(post("posts", postBody()), D);
    expect(again.status).toBe(409);
    expect(repo.posts.get(D)).toHaveLength(1);
  });

  it("requires the disclosure tick when the offer asks for it, and does not when it does not", async () => {
    const refused = await build().logPost(post("posts", postBody({ disclosure_attested: false })), D);
    expect(refused.status).toBe(422);
    expect(JSON.stringify(await refused.json())).toContain("disclosure_attested");
    expect(repo.deliverables.get(D)?.status).toBe("pending");
    repo.add(context({ disclosureRequired: false }));
    expect((await build().logPost(post("posts", postBody({ disclosure_attested: false })), D)).status).toBe(201);
  });

  it("refuses a platform the offer does not list, with an explanation", async () => {
    const response = await build().logPost(post("posts", postBody({ platform: "instagram", url: "https://www.instagram.com/reel/a/" })), D);
    expect(response.status).toBe(422);
    expect(JSON.stringify(await response.json())).toContain("not_in_offer");
  });

  it("refuses 'other', which no offer can list", async () => {
    const response = await build().logPost(post("posts", postBody({ platform: "other", url: "https://example.com/p" })), D);
    expect(response.status).toBe(422);
  });

  it("refuses a URL that is not https on that platform", async () => {
    for (const url of ["http://www.youtube.com/watch?v=1", "https://www.tiktok.com/@a/video/1", "https://youtube.com.evil.example/x", "javascript:alert(1)"]) {
      expect((await build().logPost(post("posts", postBody({ url })), D)).status).toBe(422);
    }
    expect(repo.deliverables.get(D)?.status).toBe("pending");
  });

  it("cannot post once approved, rejected, lapsed or cancelled", async () => {
    for (const status of ["approved", "rejected", "lapsed", "cancelled", "fix_requested"]) {
      repo.add(context({ status }));
      expect((await build().logPost(post("posts", postBody({ url: `https://youtu.be/${status}` })), D)).status).toBe(409);
    }
  });

  it("is refused while the deal is not active", async () => {
    repo.add(context({ dealStatus: "measuring" }));
    expect((await build().logPost(post("posts", postBody()), D)).status).toBe(409);
  });
});

describe("who may do what", () => {
  it("the founder cannot log a post: 403", async () => {
    signedIn = FOUNDER;
    expect((await build().logPost(post("posts", postBody()), D)).status).toBe(403);
  });

  it("the creator cannot approve or ask for a fix: 403", async () => {
    repo.add(context({ status: "posted" }));
    expect((await build().approve(post("approve"), D)).status).toBe(403);
    expect((await build().requestFix(post("fix"), D)).status).toBe(403);
  });

  it("a stranger gets 404, the same as an unknown deliverable", async () => {
    signedIn = STRANGER;
    expect((await build().logPost(post("posts", postBody()), D)).status).toBe(404);
    signedIn = CREATOR;
    expect((await build().logPost(post("posts", postBody()), "55555555-5555-4555-8555-555555555550")).status).toBe(404);
  });

  it("401 when signed out, 403 for another origin, 404 for a bad id", async () => {
    signedIn = null;
    expect((await build().logPost(post("posts", postBody()), D)).status).toBe(401);
    signedIn = CREATOR;
    expect((await build().logPost(post("posts", postBody(), { origin: "https://evil.example.com" }), D)).status).toBe(403);
    expect((await build().logPost(post("posts", postBody()), "nope")).status).toBe(404);
  });

  it("rejects a body that is not JSON or has unknown fields", async () => {
    expect((await build().logPost(post("posts", "not json"), D)).status).toBe(422);
    expect((await build().logPost(post("posts", { ...postBody(), extra: 1 }), D)).status).toBe(422);
  });
});

describe("the optional draft step", () => {
  const draft = { url: "https://www.loom.com/share/abc" };

  it("submits a draft when the offer asks for one, then the founder approves, then the creator posts", async () => {
    repo.add(context({ requireDraftLink: true }));
    const handlers = build();
    expect((await handlers.draft(post("draft", draft), D)).status).toBe(200);
    expect(repo.deliverables.get(D)?.status).toBe("draft_submitted");
    expect(repo.deliverables.get(D)?.draftUrl).toBe(draft.url);

    signedIn = FOUNDER;
    expect((await handlers.approveDraft(post("draft/approve"), D)).status).toBe(200);
    expect(repo.deliverables.get(D)?.status).toBe("draft_approved");

    signedIn = CREATOR;
    expect((await handlers.logPost(post("posts", postBody()), D)).status).toBe(201);
  });

  it("refuses a draft when the offer does not ask for one", async () => {
    expect((await build().draft(post("draft", draft), D)).status).toBe(409);
  });

  it("refuses a draft link that is not one of the private-link services", async () => {
    repo.add(context({ requireDraftLink: true }));
    expect((await build().draft(post("draft", { url: "https://example.com/v" }), D)).status).toBe(422);
  });

  it("the founder requests changes with a note up to 300 characters, and the creator resubmits", async () => {
    repo.add(context({ requireDraftLink: true, status: "draft_submitted", draftUrl: draft.url }));
    signedIn = FOUNDER;
    const handlers = build();
    expect((await handlers.requestChanges(post("draft/changes", { note: "x".repeat(301) }), D)).status).toBe(422);
    expect((await handlers.requestChanges(post("draft/changes", {}), D)).status).toBe(422);
    expect((await handlers.requestChanges(post("draft/changes", { note: "Show the price on screen." }), D)).status).toBe(200);
    expect(repo.deliverables.get(D)?.status).toBe("changes_requested");
    expect(repo.audit.at(-1)?.after).toMatchObject({ note: "Show the price on screen." });

    signedIn = CREATOR;
    expect((await handlers.draft(post("draft", { url: "https://www.loom.com/share/v2" }), D)).status).toBe(200);
    expect(repo.deliverables.get(D)?.status).toBe("draft_submitted");
  });

  it("the same draft link twice changes nothing the second time", async () => {
    repo.add(context({ requireDraftLink: true }));
    const handlers = build();
    await handlers.draft(post("draft", draft), D);
    const calls = repo.applyCalls;
    expect((await handlers.draft(post("draft", draft), D)).status).toBe(200);
    expect(repo.applyCalls).toBe(calls);
  });
});

describe("founder approval, fix, and resubmission", () => {
  beforeEach(() => {
    repo.add(context({ status: "posted", firstPostedAt: NOW }));
  });

  it("approve: posted becomes approved with approved_at; a second approve is the same answer", async () => {
    signedIn = FOUNDER;
    const handlers = build();
    expect((await handlers.approve(post("approve"), D)).status).toBe(200);
    expect(repo.deliverables.get(D)).toMatchObject({ status: "approved", approvedAt: NOW });
    const calls = repo.applyCalls;
    expect((await handlers.approve(post("approve"), D)).status).toBe(200);
    expect(repo.applyCalls).toBe(calls);
  });

  it("one fix only: the second request is refused, and approve is still possible", async () => {
    signedIn = FOUNDER;
    const handlers = build();
    expect((await handlers.requestFix(post("fix", { note: "Add the disclosure." }), D)).status).toBe(200);
    expect(repo.deliverables.get(D)).toMatchObject({ status: "fix_requested", fixRequestedAt: NOW });

    signedIn = CREATOR;
    expect((await handlers.resubmit(post("resubmit", postBody({ url: "https://www.youtube.com/watch?v=fixed" })), D)).status).toBe(200);
    expect(repo.deliverables.get(D)?.status).toBe("posted");

    signedIn = FOUNDER;
    const second = await handlers.requestFix(post("fix"), D);
    expect(second.status).toBe(409);
    expect(JSON.stringify(await second.json())).toContain("approve");
    expect((await handlers.approve(post("approve"), D)).status).toBe(200);
  });

  it("resubmitting the same URL moves its time forward, so the 3-day review clock restarts", async () => {
    signedIn = FOUNDER;
    const handlers = build();
    repo.posts.set(D, [{ id: "p1", platform: "youtube", url: postBody().url, postedAt: new Date("2026-12-01T00:00:00.000Z"), disclosureAttested: true, ownerVerified: false }]);
    await handlers.requestFix(post("fix"), D);
    signedIn = CREATOR;
    expect((await handlers.resubmit(post("resubmit", postBody()), D)).status).toBe(200);
    expect(repo.posts.get(D)).toHaveLength(1);
    expect(repo.posts.get(D)?.[0]?.postedAt).toEqual(NOW);
  });

  it("a resubmission still needs a valid post and the disclosure tick", async () => {
    repo.add(context({ status: "fix_requested", fixRequestedAt: NOW }));
    expect((await build().resubmit(post("resubmit", postBody({ disclosure_attested: false })), D)).status).toBe(422);
    expect((await build().resubmit(post("resubmit", postBody({ url: "https://evil.example/x" })), D)).status).toBe(422);
    expect(repo.deliverables.get(D)?.status).toBe("fix_requested");
  });

  it("the founder cannot approve a deliverable that has not been posted", async () => {
    repo.add(context({ status: "pending" }));
    signedIn = FOUNDER;
    expect((await build().approve(post("approve"), D)).status).toBe(409);
  });

  it("a deliverable that changes between the read and the write is a 409, not a double move", async () => {
    signedIn = FOUNDER;
    repo.beforeApply = () => repo.add(context({ status: "approved" }));
    expect((await build().requestFix(post("fix"), D)).status).toBe(409);
    expect(repo.deliverables.get(D)?.status).toBe("approved");
  });
});
