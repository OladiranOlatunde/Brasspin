import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoPlayer } from "./demo-player";
import { MOCK_WRAPPERS } from "./mock-wrapper";
import type { PublishedWrapper } from "./wrapper-types";
import { WrapperView } from "./wrapper-view";

afterEach(cleanup);

describe("DemoPlayer", () => {
  const ALLOWED = "https://www.youtube-nocookie.com/embed/sample";

  it("loads nothing until play, then loads the allowlisted embed in a sandbox", () => {
    const { container } = render(<DemoPlayer embedUrl={ALLOWED} posterSrc={null} title="Demo" />);
    expect(container.querySelector("iframe")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Play demo" }));
    const frame = container.querySelector("iframe");
    expect(frame?.getAttribute("src")).toBe(ALLOWED);
    expect(frame?.getAttribute("title")).toBe("Demo");
    expect(frame?.getAttribute("sandbox")).toContain("allow-scripts");
    expect(frame?.getAttribute("sandbox")).not.toContain("allow-top-navigation");
    expect(frame?.getAttribute("referrerpolicy")).toBe("no-referrer");
  });

  it("refuses a host that is not on the allowlist, and says the video is unavailable", () => {
    const { container } = render(<DemoPlayer embedUrl="https://video.example/x" posterSrc={null} title="Demo" />);
    fireEvent.click(screen.getByRole("button", { name: "Play demo" }));
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Video unavailable. Try the link above.");
    expect(screen.getByRole("button", { name: "Play demo" })).toBeTruthy();
  });

  it("shows a first-party poster and ignores a third-party one", () => {
    const own = render(<DemoPlayer embedUrl={ALLOWED} posterSrc="/p.webp" title="Demo" />);
    expect(own.container.querySelector("img")?.getAttribute("src")).toBe("/p.webp");
    cleanup();
    const other = render(<DemoPlayer embedUrl={ALLOWED} posterSrc="https://i.ytimg.com/p.jpg" title="Demo" />);
    expect(other.container.querySelector("img")).toBeNull();
  });
});

describe("copy code", () => {
  it("copies the code and says so, then goes back", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<WrapperView data={MOCK_WRAPPERS.published as PublishedWrapper} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Copied/ })).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith("DANA20");
  });

  it("claims nothing when the browser refuses", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<WrapperView data={MOCK_WRAPPERS.published as PublishedWrapper} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: /Copied/ })).toBeNull();
  });
});

describe("report this page", () => {
  it("is a disclosure with a plain form: four reasons, an optional note, posting to the given action", () => {
    const { container } = render(<WrapperView data={MOCK_WRAPPERS.published as PublishedWrapper} />);
    const form = container.querySelector("form");
    expect(form?.getAttribute("method")).toBe("post");
    expect(form?.getAttribute("action")).toBe("/try/dana-northwind-notes/report");
    expect(container.querySelectorAll('input[name="reason"]')).toHaveLength(4);
    expect(container.querySelector('textarea[name="note"]')).toBeTruthy();
    expect(container.querySelector("details")?.hasAttribute("open")).toBe(false);
  });
});
