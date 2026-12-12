import { apiCall, newIdempotencyKey, type Send } from "@/components/api/api-call";
import { ingestStatusSchema, installCheckSchema, resultsSchema, winnerInputSchema, type IngestStatus, type InstallCheck, type Results } from "./results-contract";
import type { z } from "zod";

// The browser's side of the proposed results and measurement routes (see results-contract.ts). Every reply is checked
// against its schema; one that does not fit is "error", never a guess.
export type LoadFailure = { ok: false; reason: "denied" | "expired" | "error" | "network" };
export type Loaded<T> = { ok: true; value: T } | LoadFailure;

function failureFor(status: number): LoadFailure {
  if (status === 401 || status === 403) return { ok: false, reason: "denied" };
  if (status === 410) return { ok: false, reason: "expired" };
  return { ok: false, reason: "error" };
}

async function read<S extends z.ZodType>(path: string, schema: S, send?: Send): Promise<Loaded<z.infer<S>>> {
  const reply = await apiCall(path, { method: "GET" }, send);
  if (reply === "network") return { ok: false, reason: "network" };
  if (reply.status !== 200) return failureFor(reply.status);
  const parsed = schema.safeParse(reply.body);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, reason: "error" };
}

export type WinnerResult = { ok: true; results: Results } | { ok: false; reason: "denied" | "error" | "network" };

export type ResultsClient = {
  load: () => Promise<Loaded<Results>>;
  markWinner: (creatorId: string, notes: string | null) => Promise<WinnerResult>;
};

export function createResultsClient(offerId: string, send?: Send): ResultsClient {
  const base = `/api/v1/offers/${encodeURIComponent(offerId)}`;
  let winnerKey: string | null = null;
  return {
    load: () => read(`${base}/results`, resultsSchema, send),
    async markWinner(creatorId, notes) {
      const body = winnerInputSchema.parse({ creator_id: creatorId, notes });
      winnerKey ??= newIdempotencyKey();
      const reply = await apiCall(`${base}/winner`, { method: "POST", body, idempotencyKey: winnerKey }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      winnerKey = null;
      if (reply.status === 401 || reply.status === 403) return { ok: false, reason: "denied" };
      const parsed = resultsSchema.safeParse(reply.body);
      return reply.status === 200 && parsed.success ? { ok: true, results: parsed.data } : { ok: false, reason: "error" };
    },
  };
}

export type CheckResult = { ok: true; check: InstallCheck } | { ok: false; reason: "denied" | "error" | "network" };

export type IngestClient = {
  load: () => Promise<Loaded<IngestStatus>>;
  check: () => Promise<CheckResult>;
};

export function createIngestClient(send?: Send): IngestClient {
  let checkKey: string | null = null;
  return {
    load: () => read("/api/v1/measurement", ingestStatusSchema, send),
    async check() {
      checkKey ??= newIdempotencyKey();
      const reply = await apiCall("/api/v1/measurement/check", { method: "POST", body: {}, idempotencyKey: checkKey }, send);
      if (reply === "network") return { ok: false, reason: "network" };
      checkKey = null;
      if (reply.status === 401 || reply.status === 403) return { ok: false, reason: "denied" };
      const parsed = installCheckSchema.safeParse(reply.body);
      return reply.status === 200 && parsed.success ? { ok: true, check: parsed.data } : { ok: false, reason: "error" };
    },
  };
}
