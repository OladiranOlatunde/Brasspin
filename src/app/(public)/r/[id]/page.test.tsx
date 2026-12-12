import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReceiptScreen } from "@/components/receipts/receipt-model";
import { findMockReceipt } from "@/components/receipts/mock-receipts";

const load = vi.fn<(id: string) => Promise<ReceiptScreen>>();
vi.mock("@/components/receipts/load-receipt", () => ({ loadPublicReceipt: (id: string) => load(id) }));
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T,>(fn: T) => fn }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import PublicReceiptPage, { generateMetadata } from "./page";

const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => load.mockReset());

describe("/r/[id]", () => {
  it("an unknown id and a receipt that is not public both end in the same 404", async () => {
    load.mockResolvedValue({ state: "not_found" });
    await expect(PublicReceiptPage(params("unknown"))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(PublicReceiptPage(params("unpublished"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await generateMetadata(params("unknown"))).toMatchObject({ robots: { index: false, follow: false } });
  });

  it("is indexed only when the creator allowed search engines", async () => {
    const screen = findMockReceipt("public");
    if (screen?.state !== "public") throw new Error("sample missing");
    load.mockResolvedValue(screen);
    expect(await generateMetadata(params("x"))).toMatchObject({ robots: { index: false } });
    load.mockResolvedValue({ state: "public", data: { ...screen.data, allow_search_engines: true } });
    expect(await generateMetadata(params("x"))).toMatchObject({ robots: { index: true, follow: true } });
  });

  it("withdrawn and errors render a page that is never indexed", async () => {
    load.mockResolvedValue({ state: "withdrawn" });
    expect(renderToStaticMarkup(await PublicReceiptPage(params("x")))).toContain("This receipt was withdrawn.");
    expect(await generateMetadata(params("x"))).toMatchObject({ robots: { index: false } });
    load.mockResolvedValue({ state: "error" });
    expect(renderToStaticMarkup(await PublicReceiptPage(params("x")))).toContain("We couldn&#x27;t load this receipt");
  });

  it("renders the receipt the server sent, with nothing from the visitor's request", async () => {
    load.mockResolvedValue(findMockReceipt("public")!);
    const out = renderToStaticMarkup(await PublicReceiptPage(params("x")));
    expect(out).toContain("Northwind Notes");
    expect(load).toHaveBeenCalledWith("x");
  });
});
