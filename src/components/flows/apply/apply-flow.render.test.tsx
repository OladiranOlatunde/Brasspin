// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findMockOffer } from "@/components/offers/mock-offers";
import type { OfferView } from "@/components/offers/offer-types";
import { ApplyFlow } from "./apply-flow";
import { mockSubmitApplication, type SubmitResult } from "./mock-applications";

vi.mock("./mock-applications", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./mock-applications")>()),
  mockSubmitApplication: vi.fn(),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/offers" }));

function sample(slug: string): OfferView {
  const found = findMockOffer(slug);
  if (!found) throw new Error(`missing sample offer ${slug}`);
  return found.offer;
}

const OFFER = sample("northwind-notes-launch-video");
const SIMILAR = [sample("pocketbook-cli-review"), sample("lumen-forms-short-clips")];
const PITCH = "I'd show it working on a real project from start to finish.";

const send = vi.mocked(mockSubmitApplication);

function answer(result: SubmitResult) {
  send.mockResolvedValueOnce(result);
}

function mount(firstApplication = true) {
  return render(<ApplyFlow offer={OFFER} similar={SIMILAR} context={{ firstApplication }} boardOpen />);
}

function fillValidForm(firstApplication = true) {
  if (firstApplication) fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ada Quill" } });
  fireEvent.change(screen.getByLabelText("How would you promote it?"), { target: { value: PITCH } });
  fireEvent.click(screen.getByLabelText("Show the meeting-to-action-list flow on a real project."));
  fireEvent.click(screen.getByLabelText("TikTok"));
  fireEvent.change(screen.getByLabelText("Your channel handle"), { target: { value: "@ada_quill" } });
  fireEvent.click(screen.getByLabelText("Tried the demo"));
  fireEvent.click(screen.getByRole("checkbox", { name: "Short video" }));
  fireEvent.click(screen.getByRole("button", { name: "Add a country" }));
  fireEvent.change(screen.getByLabelText("Country code 1"), { target: { value: "us" } });
  fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "https://example.com/my-video" } });
  fireEvent.click(screen.getByLabelText(/I've read the terms/));
  if (firstApplication) fireEvent.click(screen.getByLabelText("I'm 18 or older."));
}

const sendButton = () => screen.getByRole("button", { name: /Send application/ });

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
    fireEvent.click(sendButton());
    expect(screen.getByText("Use between 2 and 60 characters, on one line.")).toBeTruthy();
    expect(screen.getByText("Tell Northwind Notes why you're a fit.")).toBeTruthy();
    expect(screen.getAllByText("Choose one.")).toHaveLength(2);
    expect(screen.getByText("That doesn't look like a link.")).toBeTruthy();
    expect(screen.getByText("Tick to confirm you've read the terms.")).toBeTruthy();
    expect(screen.getByText("You need to be 18 or older to apply.")).toBeTruthy();
    expect(document.activeElement?.id).toBe("apply-name");
    expect(send).not.toHaveBeenCalled();
  });

  it("blocks a first application without the 18+ tick, and asks nothing of the kind from a returning creator", () => {
    mount();
    fillValidForm();
    fireEvent.click(screen.getByLabelText("I'm 18 or older."));
    fireEvent.click(sendButton());
    expect(screen.getByText("You need to be 18 or older to apply.")).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    cleanup();
    mount(false);
    expect(screen.queryByLabelText("I'm 18 or older.")).toBeNull();
    expect(screen.queryByLabelText("Your name")).toBeNull();
  });

  it("shows a field's error when the creator leaves it", () => {
    mount();
    const pitch = screen.getByLabelText("How would you promote it?");
    expect(screen.queryByText(/why you're a fit/)).toBeNull();
    fireEvent.blur(pitch);
    expect(screen.getByText(/why you're a fit/)).toBeTruthy();
  });

  it("adds and removes link rows, up to the limit of five", () => {
    mount();
    expect(screen.queryByLabelText("Remove link 1")).toBeNull();
    for (let i = 0; i < 4; i += 1) fireEvent.click(screen.getByRole("button", { name: "Add another link" }));
    expect(screen.getAllByLabelText(/^Link \d$/)).toHaveLength(5);
    expect(screen.queryByRole("button", { name: "Add another link" })).toBeNull();
    fireEvent.click(screen.getByLabelText("Remove link 5"));
    expect(screen.getAllByLabelText(/^Link \d$/)).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Add another link" })).toBeTruthy();
  });

  it("marks only the bad link row", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Add another link" }));
    fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "https://example.com/ok" } });
    fireEvent.change(screen.getByLabelText("Link 2"), { target: { value: "not a link" } });
    fireEvent.click(sendButton());
    expect(screen.getByLabelText("Link 1").getAttribute("aria-invalid")).toBeNull();
    expect(screen.getByLabelText("Link 2").getAttribute("aria-invalid")).toBe("true");
  });

  it("sends a valid application once, with the PRD fields, then confirms it and moves focus to the heading", async () => {
    answer({ ok: true });
    mount();
    fillValidForm();
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("heading", { name: "Application sent" })).toBeTruthy());
    expect(send).toHaveBeenCalledTimes(1);
    const [slug, draft, context, attempt] = send.mock.calls[0] ?? [];
    expect(slug).toBe("northwind-notes-launch-video");
    expect(draft).toMatchObject({
      pitch: PITCH,
      angleIndex: 0,
      angleChosen: true,
      platform: "tiktok",
      handle: "@ada_quill",
      formats: ["Short video"],
      audienceCountries: ["us"],
      usesProduct: "tried",
      workLinks: ["https://example.com/my-video"],
      displayName: "Ada Quill",
      termsAccepted: true,
      adultAttested: true,
    });
    expect(context).toMatchObject({
      firstApplication: true,
      angleCount: 2,
      allowedPlatforms: ["youtube", "tiktok", "instagram", "x"],
    });
    expect(attempt).toBe(1);
    await waitFor(() => expect(document.activeElement?.id).toBe("apply-heading"));
  });

  it("ignores a second press while the first send is in flight", async () => {
    let finish: (result: SubmitResult) => void = () => {};
    send.mockReturnValueOnce(new Promise<SubmitResult>((resolve) => (finish = resolve)));
    mount();
    fillValidForm();
    const form = sendButton().closest("form") as HTMLFormElement;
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
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Something went wrong on our side"));
    expect((screen.getByLabelText("How would you promote it?") as HTMLTextAreaElement).value).toBe(PITCH);
    expect((screen.getByLabelText("Tried the demo") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("I'm 18 or older.") as HTMLInputElement).checked).toBe(true);
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("heading", { name: "Application sent" })).toBeTruthy());
    expect(send.mock.calls.map((call) => call[3])).toEqual([1, 2]);
  });

  it("explains a network failure and keeps the answers", async () => {
    send.mockRejectedValueOnce(new TypeError("offline"));
    mount();
    fillValidForm();
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Check your connection"));
    expect((screen.getByLabelText("Link 1") as HTMLInputElement).value).toBe("https://example.com/my-video");
  });

  it("when the offer closes mid-write, keeps the text and offers similar offers", async () => {
    answer({ ok: false, reason: "closed" });
    mount();
    fillValidForm();
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("heading", { name: "This offer just closed" })).toBeTruthy());
    expect(screen.getByText(PITCH)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy my answer" })).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    await waitFor(() => expect(document.activeElement?.id).toBe("apply-heading"));
  });

  it("shows the existing application when the server says one exists", async () => {
    answer({ ok: false, reason: "duplicate", existing: { angle: "Earlier answer", sentOn: "2026-12-02" } });
    mount();
    fillValidForm();
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("heading", { name: "You've already applied" })).toBeTruthy());
    expect(screen.getByText("Earlier answer")).toBeTruthy();
    expect(screen.getByText("Sent Wed 2 Dec 2026")).toBeTruthy();
  });

  it("turns server-side validation back into a notice without losing the form", async () => {
    answer({ ok: false, reason: "invalid", errors: { workLinks: "ap.err.link" } });
    mount();
    fillValidForm();
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Some answers need another look."));
  });

  it("disables sending while offline, with the reason, and sends nothing", () => {
    setOnline(false);
    mount();
    fillValidForm();
    const button = sendButton() as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText("Needs a connection to send. Your answers are kept.")).toBeTruthy();
    fireEvent.submit(button.closest("form") as HTMLFormElement);
    expect(send).not.toHaveBeenCalled();
  });
});
