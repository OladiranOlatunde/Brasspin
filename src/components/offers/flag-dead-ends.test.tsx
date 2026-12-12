import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import PublicNotFound from "@/app/(public)/not-found";
import manifest from "@/app/manifest";
import { SignInUnavailable } from "@/components/flows/auth/sign-in-unavailable";
import { WrapperView } from "@/components/wrapper/wrapper-view";

// Founder decision 2 (5 Dec 2026): with BOARD_ENABLED off /offers is a 404, so nothing else links to it.
const html = (node: React.ReactElement) => renderToStaticMarkup(node);
const linksToBoard = (markup: string) => /href="\/offers/.test(markup);

describe("links to the board while the flag is off", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("the 404 page offers no board link when off, and one when on", () => {
    vi.stubEnv("BOARD_ENABLED", "");
    expect(linksToBoard(html(PublicNotFound()))).toBe(false);
    vi.stubEnv("BOARD_ENABLED", "true");
    expect(linksToBoard(html(PublicNotFound()))).toBe(true);
  });

  it("the sign-in unavailable screen offers the board only when it is open", () => {
    expect(linksToBoard(html(<SignInUnavailable boardOpen={false} />))).toBe(false);
    expect(linksToBoard(html(<SignInUnavailable boardOpen />))).toBe(true);
  });

  it("the link page for an unknown code has no board button when off", () => {
    vi.stubEnv("BOARD_ENABLED", "");
    expect(linksToBoard(html(<WrapperView data={{ state: "unknown" }} />))).toBe(false);
    vi.stubEnv("BOARD_ENABLED", "true");
    expect(linksToBoard(html(<WrapperView data={{ state: "unknown" }} />))).toBe(true);
  });

  it("the installed-app shortcut to browse exists only while the board is on", () => {
    const urls = () => (manifest().shortcuts ?? []).map((shortcut) => shortcut.url);
    vi.stubEnv("BOARD_ENABLED", "");
    expect(urls().some((url) => url.startsWith("/offers"))).toBe(false);
    expect(urls()).toContain("/creator/deals?source=shortcut");
    vi.stubEnv("BOARD_ENABLED", "true");
    expect(urls().some((url) => url.startsWith("/offers"))).toBe(true);
  });
});
