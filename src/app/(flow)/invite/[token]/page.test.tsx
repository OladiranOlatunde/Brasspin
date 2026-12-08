import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/invites/load-invite", () => ({ loadInvite: vi.fn(async () => ({ state: "closed" })) }));

import InvitePage, { dynamic, metadata } from "./page";
import { loadInvite } from "@/components/invites/load-invite";

describe("/invite/[token]", () => {
  it("is never indexed, never sends a referrer, and is read fresh each time", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.referrer).toBe("no-referrer");
    expect(dynamic).toBe("force-dynamic");
  });

  it("reads the token from the path and renders the answer the loader gave", async () => {
    const out = renderToStaticMarkup(await InvitePage({ params: Promise.resolve({ token: "tok123" }) }));
    expect(loadInvite).toHaveBeenCalledWith("tok123");
    expect(out).toContain("This invitation is no longer open");
    expect(out).not.toContain("tok123");
  });
});
