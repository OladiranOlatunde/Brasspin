import "server-only";
import { headers } from "next/headers";
import { readRuntimeEnv } from "@/config/env";
import { privateReceiptPath, publicReceiptPath } from "./contract";
import { privateScreenFrom, publicScreenFrom, type ReceiptScreen } from "./receipt-model";

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

// The receipt pages read the API over HTTP, as the contract in contract.ts describes: the routes are Backend 1's and
// do not exist yet, so until they land every read ends as "error" (the page says so) and nothing is invented.
async function read(path: string, init: RequestInit, send: Fetch): Promise<{ status: number; body: unknown }> {
  const origin = readRuntimeEnv().appOrigin;
  const response = await send(new URL(path, origin).toString(), { ...init, cache: "no-store", redirect: "manual" });
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

// GET /api/v1/deals/{dealId}/receipt, with the visitor's own session cookie.
export async function loadPrivateReceipt(dealId: string, send: Fetch = fetch): Promise<ReceiptScreen> {
  try {
    const cookie = (await headers()).get("cookie");
    const { status, body } = await read(privateReceiptPath(dealId), { headers: { accept: "application/json", ...(cookie ? { cookie } : {}) } }, send);
    return privateScreenFrom(status, body);
  } catch {
    return { state: "error" };
  }
}

// GET /api/v1/receipts/public/{id}: no cookie is sent, so the answer can never depend on who is looking.
export async function loadPublicReceipt(id: string, send: Fetch = fetch): Promise<ReceiptScreen> {
  try {
    const { status, body } = await read(publicReceiptPath(id), { headers: { accept: "application/json" } }, send);
    return publicScreenFrom(status, body);
  } catch {
    return { state: "error" };
  }
}
