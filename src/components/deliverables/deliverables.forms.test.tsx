// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELIVERABLE_LIMITS } from "./deliverable-limits";
import { DraftForm } from "./draft-form";
import { EvidenceForm } from "./evidence-form";
import { findMockDeliverable } from "./mock-deliverables";
import { mockLogPost, mockSubmitDraft, mockSubmitEvidence } from "./mock-deliverable-api";
import { PostForm } from "./post-form";
import type { Deliverable, PostPlatform } from "./deliverable-types";

vi.mock("./mock-deliverable-api", () => ({
  mockSubmitDraft: vi.fn(),
  mockLogPost: vi.fn(),
  mockSubmitEvidence: vi.fn(),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/creator/deals" }));

const draftSend = vi.mocked(mockSubmitDraft);
const postSend = vi.mocked(mockLogPost);
const evidenceSend = vi.mocked(mockSubmitEvidence);

function sample(n: string): Deliverable {
  const found = findMockDeliverable("sample", n);
  if (!found) throw new Error(`missing sample deliverable ${n}`);
  return found.deliverable;
}

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { value, configurable: true });
  fireEvent(window, new Event(value ? "online" : "offline"));
}

function pickFiles(input: HTMLElement, files: File[]) {
  Object.defineProperty(input, "files", { value: files, configurable: true });
  fireEvent.change(input);
}

function image(name: string, type = "image/png", size = 1): File {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

beforeEach(() => {
  draftSend.mockReset();
  postSend.mockReset();
  evidenceSend.mockReset();
  window.scrollTo = vi.fn();
  setOnline(true);
});
afterEach(cleanup);

describe("DraftForm", () => {
  it("says nothing until the creator tries, then names the problem and focuses the link", async () => {
    render(<DraftForm dealId="sample" startupName="Pocketbook" deliverable={sample("2")} />);
    expect(screen.queryByText("That doesn't look like a link.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Send draft/ }));
    expect(await screen.findByText("That doesn't look like a link.")).toBeTruthy();
    expect(document.activeElement?.id).toBe("dv-draft-link");
    expect(draftSend).not.toHaveBeenCalled();
  });

  it("refuses a link that is not https, and accepts one that is", async () => {
    render(<DraftForm dealId="sample" startupName="Pocketbook" deliverable={sample("2")} />);
    const input = screen.getByLabelText("Draft link");
    fireEvent.change(input, { target: { value: "http://www.loom.com/share/abc" } });
    fireEvent.blur(input);
    expect(await screen.findByText("That doesn't look like a link.")).toBeTruthy();
    fireEvent.change(input, { target: { value: "https://www.loom.com/share/abc" } });
    expect(screen.queryByText("That doesn't look like a link.")).toBeNull();
  });

  it("sends the trimmed link once and swaps to the done screen, which takes focus", async () => {
    draftSend.mockResolvedValueOnce({ ok: true });
    render(<DraftForm dealId="sample" startupName="Pocketbook" deliverable={sample("2")} />);
    fireEvent.change(screen.getByLabelText("Draft link"), { target: { value: "  https://www.loom.com/share/abc  " } });
    fireEvent.click(screen.getByRole("button", { name: /Send draft/ }));
    await waitFor(() => expect(draftSend).toHaveBeenCalledTimes(1));
    expect(draftSend).toHaveBeenCalledWith(2, "https://www.loom.com/share/abc", 1);
    expect(await screen.findByText("Draft sent")).toBeTruthy();
    expect(screen.getByText("Pocketbook has been told. You can post once they approve it.")).toBeTruthy();
    expect(document.activeElement?.id).toBe("dv-heading");
  });

  it("keeps the answer when the send fails, then works on retry with the attempt counted", async () => {
    draftSend.mockResolvedValueOnce({ ok: false, reason: "error" });
    draftSend.mockResolvedValueOnce({ ok: true });
    render(<DraftForm dealId="sample" startupName="Pocketbook" deliverable={sample("2")} />);
    const input = screen.getByLabelText("Draft link") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "https://www.loom.com/share/abc" } });
    fireEvent.click(screen.getByRole("button", { name: /Send draft/ }));
    expect(await screen.findByText(/Something went wrong on our side/)).toBeTruthy();
    expect(input.value).toBe("https://www.loom.com/share/abc");
    fireEvent.click(screen.getByRole("button", { name: /Send draft/ }));
    await waitFor(() => expect(draftSend).toHaveBeenCalledTimes(2));
    expect(draftSend).toHaveBeenLastCalledWith(2, "https://www.loom.com/share/abc", 2);
    expect(await screen.findByText("Draft sent")).toBeTruthy();
  });

  it("shows the network failure in its own words when the send throws", async () => {
    draftSend.mockRejectedValueOnce(new Error("offline"));
    render(<DraftForm dealId="sample" startupName="Pocketbook" deliverable={sample("2")} />);
    fireEvent.change(screen.getByLabelText("Draft link"), { target: { value: "https://www.loom.com/share/abc" } });
    fireEvent.click(screen.getByRole("button", { name: /Send draft/ }));
    expect(await screen.findByText(/Check your connection and try again/)).toBeTruthy();
  });

  it("explains that the deliverable moved on, and that nothing was sent", async () => {
    draftSend.mockResolvedValueOnce({ ok: false, reason: "locked" });
    render(<DraftForm dealId="sample" startupName="Pocketbook" deliverable={sample("2")} />);
    fireEvent.change(screen.getByLabelText("Draft link"), { target: { value: "https://www.loom.com/share/abc" } });
    fireEvent.click(screen.getByRole("button", { name: /Send draft/ }));
    expect(await screen.findByText("This deliverable changed")).toBeTruthy();
    expect(screen.getByText(/nothing was sent/)).toBeTruthy();
  });

  it("keeps the answers and stops sending when the connection goes", async () => {
    setOnline(false);
    render(<DraftForm dealId="sample" startupName="Pocketbook" deliverable={sample("2")} />);
    expect(screen.getByText("Needs a connection to send. Your answers are kept.")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Send draft/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("PostForm", () => {
  function fillValidPost() {
    fireEvent.change(screen.getByLabelText("Post link"), { target: { value: "https://www.youtube.com/watch?v=abc" } });
    fireEvent.click(screen.getByLabelText("YouTube"));
    fireEvent.click(screen.getByLabelText(/clearly discloses this is paid/));
  }

  it("names every missing answer at once and focuses the link", async () => {
    render(<PostForm dealId="sample" startupName="Pocketbook" deliverable={sample("1")} mode="post" />);
    fireEvent.click(screen.getByRole("button", { name: /Log my post/ }));
    expect(await screen.findByText("That doesn't look like a link.")).toBeTruthy();
    expect(screen.getByText("Choose one.")).toBeTruthy();
    expect(screen.getByText("Tick to confirm your post says it's paid.")).toBeTruthy();
    expect(document.activeElement?.id).toBe("dv-post-link");
    expect(postSend).not.toHaveBeenCalled();
  });

  it("rejects a link that is not on the platform the creator chose", async () => {
    render(<PostForm dealId="sample" startupName="Pocketbook" deliverable={sample("1")} mode="post" />);
    fireEvent.change(screen.getByLabelText("Post link"), { target: { value: "https://www.tiktok.com/@dana/video/9" } });
    fireEvent.click(screen.getByLabelText("YouTube"));
    fireEvent.click(screen.getByLabelText(/clearly discloses this is paid/));
    fireEvent.click(screen.getByRole("button", { name: /Log my post/ }));
    expect(await screen.findByText("That link isn't on the platform you chose.")).toBeTruthy();
    expect(postSend).not.toHaveBeenCalled();
  });

  it("sends the link and platform once and says the window has started", async () => {
    postSend.mockResolvedValueOnce({ ok: true });
    render(<PostForm dealId="sample" startupName="Pocketbook" deliverable={sample("1")} mode="post" />);
    fillValidPost();
    fireEvent.click(screen.getByRole("button", { name: /Log my post/ }));
    await waitFor(() => expect(postSend).toHaveBeenCalledTimes(1));
    expect(postSend).toHaveBeenCalledWith(1, { url: "https://www.youtube.com/watch?v=abc", platform: "youtube" }, 1);
    expect(await screen.findByText("Post logged")).toBeTruthy();
    expect(screen.getByText(/Pocketbook has 3 days to approve it/)).toBeTruthy();
  });

  it("offers only the platforms the offer lists", () => {
    const deliverable = { ...sample("1"), platformsAllowed: ["youtube", "x"] as PostPlatform[] };
    render(<PostForm dealId="sample" startupName="Pocketbook" deliverable={deliverable} mode="post" />);
    expect(screen.getByLabelText("YouTube")).toBeTruthy();
    expect(screen.getByLabelText("X")).toBeTruthy();
    expect(screen.queryByLabelText("TikTok")).toBeNull();
    expect(screen.getByText("This offer accepts YouTube or X.")).toBeTruthy();
  });

  it("does not ask for a disclosure when the offer does not need one", () => {
    const deliverable = { ...sample("1"), disclosureRequired: false };
    render(<PostForm dealId="sample" startupName="Pocketbook" deliverable={deliverable} mode="post" />);
    expect(screen.queryByLabelText(/clearly discloses/)).toBeNull();
  });

  it("uses the cross-post wording and button when adding another platform", () => {
    render(<PostForm dealId="sample" startupName="Pocketbook" deliverable={sample("6")} mode="cross" />);
    expect(screen.getByRole("heading", { name: "Add a post on another platform" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Add this post/ })).toBeTruthy();
    expect(screen.getByText(/If they do nothing by/)).toBeTruthy();
  });

  it("says the deliverable moved on rather than pretending the post was saved", async () => {
    postSend.mockResolvedValueOnce({ ok: false, reason: "locked" });
    render(<PostForm dealId="sample" startupName="Pocketbook" deliverable={sample("5")} mode="post" />);
    fillValidPost();
    fireEvent.click(screen.getByRole("button", { name: /Log my post/ }));
    expect(await screen.findByText("This deliverable changed")).toBeTruthy();
    expect(postSend).toHaveBeenCalledTimes(1);
  });
});

describe("EvidenceForm", () => {
  function mount(n: string) {
    return render(<EvidenceForm dealId="sample" startupName="Pocketbook" deliverable={sample(n)} />);
  }

  it("asks for a whole number, focuses the field, and sends nothing when it is not one", async () => {
    mount("13");
    fireEvent.change(screen.getByLabelText("Views"), { target: { value: "about 12k" } });
    fireEvent.click(screen.getByRole("button", { name: /Send numbers/ }));
    expect(await screen.findByText("Enter a whole number, like 12430.")).toBeTruthy();
    expect(document.activeElement?.id).toBe("dv-ev-views");
    expect(evidenceSend).not.toHaveBeenCalled();
  });

  it("sends the views as a number with the screenshot count, then says who decides", async () => {
    evidenceSend.mockResolvedValueOnce({ ok: true });
    mount("13");
    fireEvent.change(screen.getByLabelText("Views"), { target: { value: "12,430" } });
    fireEvent.click(screen.getByRole("button", { name: /Send numbers/ }));
    await waitFor(() => expect(evidenceSend).toHaveBeenCalledTimes(1));
    expect(evidenceSend).toHaveBeenCalledWith(13, { views: 12430, fileCount: 0 }, 1);
    expect(await screen.findByText("Numbers sent")).toBeTruthy();
    expect(screen.getByText("Reported by creator")).toBeTruthy();
    expect(screen.getByText(/Pocketbook has 3 days to accept or exclude them/)).toBeTruthy();
  });

  it("lists the screenshots the creator picked, and lets them take one back", () => {
    mount("13");
    const input = screen.getByLabelText("Screenshots", { selector: "input" }) as HTMLInputElement;
    pickFiles(input, [image("first.png"), image("second.jpg", "image/jpeg")]);
    expect(screen.getByText("first.png")).toBeTruthy();
    expect(screen.getByText("second.jpg")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove first.png" }));
    expect(screen.queryByText("first.png")).toBeNull();
    expect(screen.getByText("second.jpg")).toBeTruthy();
  });

  it("refuses a sixth screenshot and names the limit", async () => {
    mount("13");
    const input = screen.getByLabelText("Screenshots", { selector: "input" });
    pickFiles(
      input,
      Array.from({ length: DELIVERABLE_LIMITS.MAX_FILES + 1 }, (_, i) => image(`shot-${i}.png`)),
    );
    fireEvent.change(screen.getByLabelText("Views"), { target: { value: "120" } });
    fireEvent.click(screen.getByRole("button", { name: /Send numbers/ }));
    expect(await screen.findByText("You can add up to 5 screenshots.")).toBeTruthy();
    expect(document.activeElement?.id).toBe("dv-ev-files");
    expect(evidenceSend).not.toHaveBeenCalled();
  });

  it("names each file that is the wrong type, too large or empty, and refuses to send", async () => {
    mount("13");
    const input = screen.getByLabelText("Screenshots", { selector: "input" });
    pickFiles(input, [
      image("notes.txt", "text/plain"),
      image("huge.png", "image/png", DELIVERABLE_LIMITS.MAX_FILE_BYTES + 1),
      image("blank.webp", "image/webp", 0),
    ]);
    fireEvent.change(screen.getByLabelText("Views"), { target: { value: "120" } });
    fireEvent.click(screen.getByRole("button", { name: /Send numbers/ }));
    expect(await screen.findByText("notes.txt isn't a PNG, JPEG or WebP image.")).toBeTruthy();
    expect(screen.getByText("huge.png is over 5 MB.")).toBeTruthy();
    expect(screen.getByText("blank.webp is empty.")).toBeTruthy();
    expect(evidenceSend).not.toHaveBeenCalled();
  });

  it("keeps the numbers and the files when the send fails, then works on retry", async () => {
    evidenceSend.mockResolvedValueOnce({ ok: false, reason: "error" });
    evidenceSend.mockResolvedValueOnce({ ok: true });
    mount("13");
    const input = screen.getByLabelText("Screenshots", { selector: "input" });
    pickFiles(input, [image("shot.png")]);
    const views = screen.getByLabelText("Views") as HTMLInputElement;
    fireEvent.change(views, { target: { value: "900" } });
    fireEvent.click(screen.getByRole("button", { name: /Send numbers/ }));
    expect(await screen.findByText(/Something went wrong on our side/)).toBeTruthy();
    expect(views.value).toBe("900");
    expect(screen.getByText("shot.png")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Send numbers/ }));
    await waitFor(() => expect(evidenceSend).toHaveBeenCalledTimes(2));
    expect(evidenceSend).toHaveBeenLastCalledWith(13, { views: 900, fileCount: 1 }, 2);
    expect(await screen.findByText("Numbers sent")).toBeTruthy();
  });

  it("cannot send while offline, and says the answers are kept", () => {
    setOnline(false);
    mount("13");
    expect(screen.getByText("Needs a connection to send. Your answers are kept.")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Send numbers/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
