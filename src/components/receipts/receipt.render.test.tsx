import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import ReceiptPreviewPage from "@/app/preview/receipt/[state]/page";
import { findBannedWords } from "@/components/copy/banned-words.test-utils";
import type { ReceiptActions } from "./receipt-api";
import { findMockReceipt, MOCK_RECEIPT_STATES, sampleReceiptActions } from "./mock-receipts";
import { ReceiptView } from "./receipt-view";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const view = (state: string) => findMockReceipt(state)!;
const actions = (over: Partial<ReceiptActions> = {}): ReceiptActions => ({ ...sampleReceiptActions, ...over });
const plain = (state: string) => html(state).replace(/<[^>]+>/g, "");
const html = (state: string) => renderToStaticMarkup(<ReceiptView screen={view(state)} actions={actions()} returnPath="/r/x" dealsHref="/creator/deals" />);
const mount = (state: string, over: Partial<ReceiptActions> = {}) =>
  render(<ReceiptView screen={view(state)} actions={actions(over)} returnPath="/r/x" dealsHref="/creator/deals" />);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the receipt card (US-12: facts, each with its source)", () => {
  const out = html("creator");

  it("shows parties, dates, deliverables, every result with its source, the payment record and the amount", () => {
    for (const text of ["Northwind Notes · Creator launch", "Mei Tanaka", "Deal completed Sat 5 Dec 2026", "3 of 3 approved", "Views", "30,000", "YouTube API", "Link page · lower bound", "Verified signups", "64", "Server event", "Stripe", "Attribution window: 14 days.", "Marked as paid Sat 5 Dec 2026", "Payment was marked within the agreed time.", "Amount marked", "Confirmed by Mei Tanaka on Sat 5 Dec 2026", "Receipt 5b64c7f21a4e", "hasn&#x27;t changed since it was issued", "Recorded on"]) {
      expect(out, text).toContain(text);
    }
  });

  it("shows revenue and the amount as formatted money", () => {
    expect(plain("creator")).toContain("$420.00");
    expect(plain("creator")).toContain("$750.00");
  });

  it("carries the Safari and iOS attribution line", () => {
    expect(out).toContain("Some browsers limit tracking");
  });

  it("never claims anything the data does not say: an unnamed creator is 'The creator'", () => {
    const unnamed = html("public-unnamed");
    expect(unnamed).toContain("Confirmed by the creator on");
    expect(unnamed).not.toContain("Mei Tanaka");
  });
});

describe("public page: only what the server put in its reply", () => {
  it("amount absent: says exact spend is hidden, shows no amount", () => {
    const out = html("public-no-amount");
    expect(out).toContain("Exact spend is hidden");
    expect(out).not.toContain("$750.00");
    expect(out).not.toContain("Amount marked");
  });

  it("amount present: shows it. Has one h1, no sharing toggles, no feedback chips, no rebook", () => {
    const out = html("public");
    expect(plain("public")).toContain("$750.00");
    expect(out.split("<h1").length - 1).toBe(1);
    expect(out).not.toContain("Show this on my profile");
    expect(out).not.toContain("Would rebook");
    expect(out).not.toContain("Work with");
    expect(out).toContain("5 of 6 said yes to working together again.");
  });

  it("starts with amounts hidden in the downloadable image", () => {
    mount("public");
    expect((screen.getByLabelText("Hide amounts") as HTMLInputElement).checked).toBe(true);
  });
});

describe("creator controls", () => {
  it("private: shows the toggle and no share tools; turning it on asks the server, then shows the public address and tools", async () => {
    const setSharing = vi.fn(actions().setSharing);
    mount("creator", { setSharing });
    expect(screen.queryByText("Copy link")).toBeNull();
    expect(screen.getByText(/private until the creator chooses/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Show this on my profile"));
    expect(await screen.findByText("Copy link")).toBeTruthy();
    expect(setSharing).toHaveBeenCalledWith({ is_public: true });
    expect(screen.getByText("This receipt is public at /r/sample-receipt.")).toBeTruthy();
    expect(screen.getByText("Saved.")).toBeTruthy();
  });

  it("allow-search-engines appears only once the receipt is public", () => {
    mount("creator");
    expect(screen.queryByLabelText("Let search engines list this receipt")).toBeNull();
    cleanup();
    mount("creator-public");
    expect(screen.getByLabelText("Let search engines list this receipt")).toBeTruthy();
  });

  it("a failed save says so and leaves the toggle as the server last said", async () => {
    mount("creator", { setSharing: async () => ({ ok: false, reason: "error" }) });
    fireEvent.click(screen.getByLabelText("Show this on my profile"));
    expect((await screen.findByRole("alert")).textContent).toBe("We couldn't save that. Try again.");
    expect((screen.getByLabelText("Show this on my profile") as HTMLInputElement).checked).toBe(false);
  });

  it("offline: says so and disables every control, and sends nothing", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const setSharing = vi.fn(actions().setSharing);
    mount("creator", { setSharing });
    expect(screen.getByText(/You're offline/)).toBeTruthy();
    expect((screen.getByLabelText("Show this on my profile") as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Show this on my profile"));
    expect(setSharing).not.toHaveBeenCalled();
  });

  it("copy link writes an absolute address, and says so", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount("creator-public");
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/r/sample-receipt`));
    expect(await screen.findByText("Receipt link copied.")).toBeTruthy();
  });
});

describe("founder controls", () => {
  it("founder sees the spend toggle and the rebook link, not the creator's toggles", async () => {
    const setSharing = vi.fn(actions().setSharing);
    mount("founder", { setSharing });
    expect(screen.queryByLabelText("Show this on my profile")).toBeNull();
    expect(screen.getByRole("link", { name: "Work with Mei Tanaka again" }).getAttribute("href")).toBe("/founder/deals/sample/rebook");
    fireEvent.click(screen.getByLabelText("Allow exact spend to show on the public receipt"));
    await waitFor(() => expect(setSharing).toHaveBeenCalledWith({ show_spend: true }));
  });

  it("the other party's field is refused in words", async () => {
    mount("founder", { setSharing: async () => ({ ok: false, reason: "forbidden" }) });
    fireEvent.click(screen.getByLabelText("Allow exact spend to show on the public receipt"));
    expect((await screen.findByRole("alert")).textContent).toBe("Only the creator can change this.");
  });
});

describe("feedback: yes or no, nothing else", () => {
  it("shows the viewer's three questions as pressed-state chips and saves an answer", async () => {
    const answer = vi.fn(async () => ({ ok: true as const }));
    mount("creator", { answer });
    expect(screen.getByText("Paid on time")).toBeTruthy();
    expect(screen.queryByText("Would rebook")).toBeNull();
    const yes = screen.getAllByRole("button", { name: "Yes" })[0]!;
    fireEvent.click(yes);
    await waitFor(() => expect(yes.getAttribute("aria-pressed")).toBe("true"));
    expect(answer).toHaveBeenCalledWith("paid", "yes");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("a failed answer says so and does not mark it pressed", async () => {
    mount("creator", { answer: async () => ({ ok: false, reason: "error" }) });
    const no = screen.getAllByRole("button", { name: "No" })[0]!;
    fireEvent.click(no);
    expect((await screen.findByRole("alert")).textContent).toBe("We couldn't save that answer. Try again.");
    expect(no.getAttribute("aria-pressed")).toBe("false");
  });
});

describe("no receipt, and why (founder ruling 1: none for silence)", () => {
  it("unacknowledged: says no receipt is issued, shows no card, no amount, no share tools", () => {
    const out = html("none-unacknowledged");
    expect(out).toContain("No receipt for this deal");
    expect(out).toContain("no receipt is issued");
    expect(out).not.toContain("$");
    expect(out).not.toContain("Share this receipt");
    expect(out).toContain('href="/creator/deals"');
  });

  it("disputed and not yet settled each give their own reason", () => {
    expect(html("none-disputed")).toContain("A receipt can be issued when the dispute is resolved.");
    expect(html("none-not-settled")).toContain("A receipt appears after the creator acknowledges the statement.");
  });
});

describe("the other states", () => {
  it("loading: busy, with no figures", () => {
    const out = html("loading");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading your receipt…");
    expect(out).not.toContain("$");
  });

  it("error: says it is on our side and offers Try again", () => {
    const out = html("error");
    expect(out).toContain("We couldn&#x27;t load this receipt");
    expect(out).toContain("Try again");
  });

  it("permission: signed out goes to sign in and back; not yours says so and shows nothing of the receipt", () => {
    const signedOut = html("signed-out");
    expect(signedOut).toContain("Sign in to see this receipt.");
    expect(signedOut).toContain('href="/sign-in?returnTo=%2Fr%2Fx"');
    const notYours = html("not-yours");
    expect(notYours).toContain("We can&#x27;t show you this receipt.");
    expect(notYours).not.toContain("Northwind");
  });

  it("not found says one thing, with no hint whether the id exists", () => {
    const out = html("not-found");
    expect(out).toContain("This receipt isn&#x27;t available");
    expect(out).toContain("The link may be wrong, or the receipt isn&#x27;t public.");
  });

  it("withdrawn says only that, with no details", () => {
    const out = html("withdrawn");
    expect(out).toContain("This receipt was withdrawn.");
    expect(out).not.toContain("Northwind");
  });
});

describe("copy and structure, in every state", () => {
  for (const state of MOCK_RECEIPT_STATES) {
    it(`${state}: no banned wording, no inline style, one h1, valid structure`, () => {
      const out = html(state);
      expect(findBannedWords(out.replace(/<[^>]+>/g, " "))).toEqual([]);
      expect(new DOMParser().parseFromString(out, "text/html").querySelector("[style]")).toBeNull();
      expect(out.split("<h1").length - 1).toBe(1);
      const doc = new DOMParser().parseFromString(`<!doctype html><html lang="en"><head><title>Receipt</title></head><body><main id="main">${out}</main></body></html>`, "text/html");
      expect(auditDocument(doc, { requireLang: true, requireTitle: true, requireMain: true })).toEqual([]);
    });
  }

  it("the preview route 404s for an unknown state", async () => {
    await expect(ReceiptPreviewPage({ params: Promise.resolve({ state: "nope" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
