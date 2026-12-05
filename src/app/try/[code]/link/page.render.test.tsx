// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import WrapperLinkPage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("server-only", () => ({}));

const params = (code: string) => Promise.resolve({ code });

afterEach(() => vi.unstubAllEnvs());

describe("/try/[code]/link route", () => {
  it("renders a wrapper without exposing a destination and keeps the CTA on the go route", async () => {
    const html = renderToStaticMarkup(await WrapperLinkPage({ params: params("published") }));
    expect(html).toContain('href="/try/published/go"');
    expect(html).not.toContain("https://northwind.example");
    expect(html).not.toMatch(/href="https?:/);
    expect(html).not.toContain("Set-Cookie");
  });

  it("renders the EC-36 unavailable destination state with a disabled CTA", async () => {
    const html = renderToStaticMarkup(await WrapperLinkPage({ params: params("unavailable") }));
    expect(html).toContain("Temporarily unavailable");
    expect(html).not.toContain('href="/try/unavailable/go"');
  });

  it("redirects direct-mode codes back through /try/[code] for click accounting", async () => {
    await expect(WrapperLinkPage({ params: params("direct-mode") })).rejects.toThrow("redirect:/try/direct-mode");
  });

  it("sets noindex and a canonical link to /try/[code] for every state", async () => {
    vi.stubEnv("APP_ORIGIN", "https://app.example.com");
    const metadata = await generateMetadata({ params: params("unavailable") });
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.alternates?.canonical).toBe("/try/unavailable");
    expect(metadata.metadataBase?.toString()).toBe("https://app.example.com/");
    const unknown = await generateMetadata({ params: params("missing") });
    expect(unknown.robots).toEqual({ index: false, follow: false });
    expect(unknown.alternates?.canonical).toBe("/try/missing");
  });

  it("keeps the preview page dev-only and noindex", () => {
    const source = readFileSync(join(process.cwd(), "src/app/preview/wrapper/[state]/page.tsx"), "utf8");
    expect(source).toContain('process.env.NODE_ENV === "production"');
    expect(source).toContain("wrapperMetadata(data)");
  });
});
