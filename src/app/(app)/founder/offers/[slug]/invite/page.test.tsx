import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
const load = vi.fn();
vi.mock("@/components/invites/load-founder-invite", () => ({ loadFounderInvite: (slug: string) => load(slug) }));

import FounderInvitePage, { dynamic, metadata } from "./page";

describe("/founder/offers/[slug]/invite", () => {
  it("is never indexed and is read fresh each time", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(dynamic).toBe("force-dynamic");
  });

  it("no session sends the founder to sign in and back here", async () => {
    load.mockResolvedValue({ kind: "signin" });
    await expect(FounderInvitePage({ params: Promise.resolve({ slug: "northwind-launch" }) })).rejects.toThrow("REDIRECT /sign-in?returnTo=%2Ffounder%2Foffers%2Fnorthwind-launch%2Finvite");
  });

  it("renders the state the loader gave", async () => {
    load.mockResolvedValue({ kind: "page", view: { state: "denied" }, offerId: null });
    const out = renderToStaticMarkup(await FounderInvitePage({ params: Promise.resolve({ slug: "x" }) }));
    expect(load).toHaveBeenCalledWith("x");
    expect(out).toContain("You can&#x27;t send invites for this offer.");
  });
});
