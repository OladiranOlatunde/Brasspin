import type { PostPlatform } from "./deliverable-types";

// Stand-ins for the deliverable endpoints under /api/v1 until they are wired. Nothing here is saved or sent.
// Each sample deliverable behaves one fixed way so every outcome can be reviewed:
//   2  the first draft send fails (server error), then it works
//   1  the first post send fails (server error), then it works
//   5  the post is refused: the deliverable changed while the creator was working
//   8  the first send of numbers fails, then it works
//   everything else works
export type SendResult = { ok: true } | { ok: false; reason: "error" | "locked" };

const MOCK_LATENCY_MS = 600;

function later<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), MOCK_LATENCY_MS);
  });
}

// `attempt` is 1 for the first send of a form, 2 for the next, and so on.
export function mockSubmitDraft(n: number, _link: string, attempt: number): Promise<SendResult> {
  if (n === 2 && attempt === 1) return later({ ok: false, reason: "error" });
  return later({ ok: true });
}

export function mockLogPost(n: number, _post: { url: string; platform: PostPlatform }, attempt: number): Promise<SendResult> {
  if (n === 5) return later({ ok: false, reason: "locked" });
  if (n === 1 && attempt === 1) return later({ ok: false, reason: "error" });
  return later({ ok: true });
}

export function mockSubmitEvidence(n: number, _evidence: { views: number; fileCount: number }, attempt: number): Promise<SendResult> {
  if (n === 8 && attempt === 1) return later({ ok: false, reason: "error" });
  return later({ ok: true });
}
