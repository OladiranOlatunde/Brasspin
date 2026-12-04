// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findMockOffer } from "@/components/offers/mock-offers";
import type { OfferView } from "@/components/offers/offer-types";
import { ApplyFlow } from "./apply-flow";
import { mockSubmitApplication, type SubmitResult } from "./mock-applications";

vi.mock("./mock-applications", () => ({ mockSubmitApplication: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/offers" }));

function sample(slug: string): OfferView {
  const found = findMockOffer(slug);
  if (!found) throw new Error(`missing sample offer ${slug}`);
  return found.offer;
}

const OFFER = sample("northwind-notes-launch-video");
const SIMILAR = [sample("pocketbook-cli-review"), sample("lumen-forms-short-clips")];
const ANGLE = "I'd show it working on a real project from start to finish.";

const send = vi.mocked(mockSubmitApplication);

function answer(result: SubmitResult) {
  send.mockResolvedValueOnce(result);
}

function mount() {
  return render(<ApplyFlow offer={OFFER} similar={SIMILAR} />);
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText("How would you promote it?"), { target: { value: ANGLE } });
  fireEvent.click(screen.getByLabelText("Tried the demo"));
  fireEvent.change(screen.getByLabelText("Show your strongest relevant work"), {
    target: { value: "https://example.com/my-video" },
  });
  fireEvent.click(screen.getByLabelText(/I've read the terms/));
}

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { value, configurable: true });
  fireEvent(window, new Event(value ? "online" : "offline"));
}

beforeEach(() => {
  send.mockReset();
  window.scrollTo = vi.fn();
  setOnline(true);
});
afterEach(cleanup);

describe("ApplyFlow", () => {
  it("shows no errors until the creator has tried, then names every missing answer and focuses the first", () => {
    mount();
    expect(screen.queryByText("Choose one.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    expect(screen.getByText("Tell Northwind Notes how you'd approach it (20+ characters).")).toBeTruthy();
    expect(screen.getByText("Choose one.")).toBeTruthy();
    expect(screen.getByText("That doesn't look like a link.")).toBeTruthy();
    expect(screen.getByText("Tick to confirm you've read the terms.")).toBeTruthy();
    expect(document.activeElement?.id).toBe("apply-angle");
    expect(send).not.toHaveBeenCalled();
  });

  it("shows a field's error when the creator leaves it", () => {
    mount();
    const angle = screen.getByLabelText("How would you promote it?");
    fireEvent.change(angle, { target: { value: "short" } });
    expect(screen.queryByText(/20\+ characters/)).toBeNull();
    fireEvent.blur(angle);
    expect(screen.getByText(/20\+ characters/)).toBeTruthy();
  });

  it("sends a valid application once, then confirms it and moves focus to the heading", async () => {
    answer({ ok: true });
    mount();
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Application sent" })).toBeTruthy());
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toBe("northwind-notes-launch-video");
    expect(send.mock.calls[0]?.[1]).toMatchObject({ angle: ANGLE, productUse: "tried", termsAccepted: true });
    expect(send.mock.calls[0]?.[2]).toBe(1);
    expect(document.activeElement?.id).toBe("apply-heading");
  });

  it("ignores a second press while the first send is in flight", async () => {
    let finish: (result: SubmitResult) => void = () => {};
    send.mockReturnValueOnce(new Promise<SubmitResult>((resolve) => (finish = resolve)));
    mount();
    fillValidForm();
    const form = screen.getByRole("button", { name: /Send application|Sending/ }).closest("form") as HTMLFormElement;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(screen.getByRole("button", { name: /Sending/ }).getAttribute("aria-busy")).toBe("true"));
    expect(send).toHaveBeenCalledTimes(1);
    finish({ ok: true });
    await waitFor(() => expect(screen.getByRole("heading", { name: "Application sent" })).toBeTruthy());
  });

  it("keeps every answer when the send fails, and the retry works", async () => {
    answer({ ok: false, reason: "error" });
    answer({ ok: true });
    mount();
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Something went wrong on our side"));
    expect((screen.getByLabelText("How would you promote it?") as HTMLTextAreaElement).value).toBe(ANGLE);
    expect((screen.getByLabelText("Tried the demo") as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Application sent" })).toBeTruthy());
    expect(send.mock.calls.map((call) => call[2])).toEqual([1, 2]);
  });

  it("explains a network failure and keeps the answers", async () => {
    send.mockRejectedValueOnce(new TypeError("offline"));
    mount();
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Check your connection"));
    expect((screen.getByLabelText("Show your strongest relevant work") as HTMLInputElement).value).toBe(
      "https://example.com/my-video",
    );
  });

  it("when the offer closes mid-write, keeps the text and offers similar offers", async () => {
    answer({ ok: false, reason: "closed" });
    mount();
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "This offer just closed" })).toBeTruthy());
    expect(screen.getByText(ANGLE)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy my answer" })).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(document.activeElement?.id).toBe("apply-heading");
  });

  it("shows the existing application when the server says one exists", async () => {
    answer({ ok: false, reason: "duplicate", existing: { angle: "Earlier angle", sentOn: "2026-12-02" } });
    mount();
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "You've already applied" })).toBeTruthy());
    expect(screen.getByText("Earlier angle")).toBeTruthy();
    expect(screen.getByText("Sent Wed 2 Dec 2026")).toBeTruthy();
  });

  it("turns server-side validation back into a notice without losing the form", async () => {
    answer({ ok: false, reason: "invalid", errors: { link: "ap.err.link" } });
    mount();
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Send application/ }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Some answers need another look."));
  });

  it("disables sending while offline, with the reason, and sends nothing", () => {
    setOnline(false);
    mount();
    fillValidForm();
    const button = screen.getByRole("button", { name: /Send application/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText("Needs a connection to send. Your answers are kept.")).toBeTruthy();
    fireEvent.submit(button.closest("form") as HTMLFormElement);
    expect(send).not.toHaveBeenCalled();
  });
});
