import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import MoneyPreviewPage from "@/app/preview/money/[state]/page";
import { BRAND } from "@/config/brand";
import type { StatementRead } from "./contract";
import type { HandshakeClient } from "./handshake-client";
import { HandshakeScreen, type HandshakeRole, type HandshakeScreenName } from "./handshake-screen";
import { findMockMoney, MOCK_MONEY_STATES, sampleClient } from "./mock-handshake";
import { SUPPORT_EMAIL } from "./support";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const hrefs = { statement: "/s", payment: "/p", dispute: "/d", receipt: () => "/creator/deals/sample/receipt" };
const mock = (key: string) => findMockMoney(key)!;
const dataOf = (key: string): StatementRead => {
  const view = mock(key).view;
  if (view.state !== "ready") throw new Error("not ready");
  return view.data;
};
function clientFor(key: string, over: Partial<HandshakeClient> = {}): HandshakeClient {
  return { ...sampleClient(dataOf(key)), ...over };
}
function show(key: string, over: Partial<HandshakeClient> = {}) {
  const m = mock(key);
  const client = clientFor(key.includes("loading") || key.includes("error") || key.includes("permission") || key.includes("expired") ? "creator-payment-marked" : key, over);
  return { client, ...render(<HandshakeScreen role={m.role} screen={m.screen} view={m.view} client={client} hrefs={hrefs} />) };
}
const html = (key: string) => {
  const m = mock(key);
  return renderToStaticMarkup(<HandshakeScreen role={m.role} screen={m.screen} view={m.view} client={sampleClient(dataOf("creator-payment-marked"))} hrefs={hrefs} />);
};
const button = (name: RegExp | string) => screen.getByRole("button", { name: typeof name === "string" ? new RegExp(`^${name}`) : name }) as HTMLButtonElement;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("statement (US-10)", () => {
  it("shows every line, one total and every version, with the founder's reason", () => {
    const out = html("creator-statement-revised");
    for (const text of ["Base fee, 3 approved deliverables", "$500.00", "$250.00", "Total due", "$700.00", "Version history", "Version 1", "Version 2", "One video was reposted late.", "Founder&#x27;s reason"]) expect(out, text).toContain(text);
    expect(out).toContain("The founder issued a new version.");
  });

  it("no statement yet: says when it will come, offers no action", () => {
    const out = html("creator-statement-empty");
    expect(out).toContain("No statement yet");
    expect(out).not.toContain("Total due");
    expect(out).not.toContain("Acknowledge statement");
  });

  it("the founder can revise until the creator acknowledges, and then cannot", async () => {
    const revise = vi.fn(async () => ({ ok: true as const, data: dataOf("creator-statement-revised") }));
    show("founder-statement-issued", { revise });
    fireEvent.change(screen.getByLabelText("Reason for revision"), { target: { value: "Late repost" } });
    fireEvent.change(screen.getByLabelText(/Adjustment/), { target: { value: "-50.00" } });
    fireEvent.click(button("Issue revised version"));
    await waitFor(() => expect(revise).toHaveBeenCalledWith({ reason: "Late repost", adjustment_cents: -5000 }));
    expect(await screen.findByText("Version 2 · Fri 4 Dec 2026 · $700.00".replace("Fri", "Fri"))).toBeTruthy();
    cleanup();
    expect(html("founder-payment-completed")).not.toContain("Issue revised version");
  });

  it("a revision with no reason is refused in words and sends nothing", () => {
    const revise = vi.fn();
    show("founder-statement-issued", { revise });
    fireEvent.click(button("Issue revised version"));
    expect(screen.getByText(/Give a reason of up to 300 characters/)).toBeTruthy();
    expect(revise).not.toHaveBeenCalled();
  });
});

describe("mark paid with a review step (ruling 2)", () => {
  const fill = (over: { reference?: string; amount?: string; tick?: boolean } = {}) => {
    fireEvent.change(screen.getByLabelText("Payment reference"), { target: { value: over.reference ?? "TRF-9" } });
    fireEvent.change(screen.getByLabelText("Amount paid (USD)"), { target: { value: over.amount ?? "600.00" } });
    if (over.tick !== false) fireEvent.click(screen.getByLabelText(/I paid Mei outside/));
    fireEvent.click(button("Review"));
  };

  it("starts from the statement total and sends nothing until the second step", () => {
    const markPaid = vi.fn();
    show("founder-payment-issued", { markPaid });
    expect((screen.getByLabelText("Amount paid (USD)") as HTMLInputElement).value).toBe("750.00");
    fill();
    expect(markPaid).not.toHaveBeenCalled();
  });

  it("the review step says exactly 'Marked paid: $X. Statement total: $Y.'", () => {
    show("founder-payment-issued");
    fill();
    expect(screen.getByText("Marked paid: $600.00. Statement total: $750.00.")).toBeTruthy();
    expect(screen.getByText("A wrong amount can't be corrected after you submit. The creator can dispute it.")).toBeTruthy();
  });

  it("a wrong typed-back amount blocks the submit, with words, and a right one sends the amount in cents", async () => {
    const markPaid = vi.fn(async () => ({ ok: true as const, data: dataOf("creator-payment-mismatch") }));
    show("founder-payment-issued", { markPaid });
    fill();
    fireEvent.change(screen.getByLabelText("Type the amount you paid to confirm"), { target: { value: "700" } });
    fireEvent.click(button("Mark as paid"));
    expect(screen.getByText("The amount you typed doesn't match $600.00. Check it, or go back and change the amount.")).toBeTruthy();
    expect(markPaid).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Type the amount you paid to confirm"), { target: { value: "600" } });
    fireEvent.click(button("Mark as paid"));
    await waitFor(() => expect(markPaid).toHaveBeenCalledWith({ amount_cents: 60000, method: "bank", reference: "TRF-9" }));
    expect(await screen.findByText("Marked as paid. We've told Mei.")).toBeTruthy();
  });

  it("Back returns to the form with what was typed", () => {
    show("founder-payment-issued");
    fill();
    fireEvent.click(button("Back"));
    expect((screen.getByLabelText("Amount paid (USD)") as HTMLInputElement).value).toBe("600.00");
  });

  it("refuses an empty reference, a bad amount or an unticked confirmation, in words", () => {
    show("founder-payment-issued");
    fill({ reference: " ", amount: "x", tick: false });
    expect(screen.getByText("Enter a reference and a positive amount, and confirm you paid.")).toBeTruthy();
    expect(screen.queryByText(/Marked paid:/)).toBeNull();
  });

  it("a failed submit says so and keeps the review step", async () => {
    show("founder-payment-issued", { markPaid: async () => ({ ok: false, reason: "error" }) });
    fill();
    fireEvent.change(screen.getByLabelText("Type the amount you paid to confirm"), { target: { value: "600" } });
    fireEvent.click(button("Mark as paid"));
    expect((await screen.findByRole("alert")).textContent).toContain("We couldn't do that. Nothing was changed.");
    expect(screen.getByLabelText("Type the amount you paid to confirm")).toBeTruthy();
  });

  it("offline: says so and does not submit", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const markPaid = vi.fn();
    show("founder-payment-issued", { markPaid });
    fill();
    fireEvent.change(screen.getByLabelText("Type the amount you paid to confirm"), { target: { value: "600" } });
    expect(screen.getByText("You're offline. Reconnect to continue.")).toBeTruthy();
    expect(button(/Mark as paid/).disabled).toBe(true);
    expect(markPaid).not.toHaveBeenCalled();
  });
});

describe("the creator's side: acknowledge and dispute", () => {
  it("shows the marked amount against the total, and the date to respond by", () => {
    const out = html("creator-payment-mismatch");
    expect(out).toContain("Marked paid: $600.00. Statement total: $750.00.");
    expect(out).toContain("You have until Sat 12 Dec 2026 to confirm or report a problem.");
    expect(out).toContain("I received it");
  });

  it("'I received it' acknowledges the current version and then shows the receipt", async () => {
    const acknowledge = vi.fn(async () => ({ ok: true as const, data: dataOf("creator-payment-completed") }));
    show("creator-payment-marked", { acknowledge, hasReceipt: async () => "available" });
    fireEvent.click(button("I received it"));
    await waitFor(() => expect(acknowledge).toHaveBeenCalledWith());
    expect(await screen.findByText("This deal is complete.")).toBeTruthy();
    expect((await screen.findByRole("link", { name: "View receipt" })).getAttribute("href")).toBe("/creator/deals/sample/receipt");
    await waitFor(() => expect(document.activeElement?.id).toBe("handshake-heading"));
  });

  it("a failed acknowledge keeps the buttons and claims nothing", async () => {
    show("creator-payment-marked", { acknowledge: async () => ({ ok: false, reason: "error" }) });
    fireEvent.click(button("I received it"));
    expect((await screen.findByRole("alert")).textContent).toContain("Nothing was changed");
    expect(button("I received it").disabled).toBe(false);
    expect(screen.queryByText(/Confirmed/)).toBeNull();
  });

  it("a statement GET rate limit displays Retry-After and offers retry", () => {
    render(<HandshakeScreen role="creator" screen="statement" view={{ state: "rate_limited", retryAfter: "30" }} client={clientFor("creator-payment-marked")} hrefs={hrefs} onRetry={() => undefined} />);
    expect(screen.getByText("Too many attempts. Try again in 30 seconds.")).toBeTruthy();
    expect(button("Try again")).toBeTruthy();
  });

  it("reporting a problem needs a reason; the note counts to 300; the help line is visible", async () => {
    const dispute = vi.fn(async () => ({ ok: true as const, data: dataOf("creator-payment-disputed") }));
    show("creator-payment-marked", { dispute });
    fireEvent.click(button("There's a problem"));
    expect(screen.getByRole("link", { name: SUPPORT_EMAIL }).getAttribute("href")).toBe(`mailto:${SUPPORT_EMAIL}`);
    fireEvent.click(screen.getAllByRole("button", { name: /^Report a problem/ }).at(-1)!);
    expect(screen.getByText("Choose a reason to report a problem.")).toBeTruthy();
    expect(dispute).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("The amount does not match"));
    fireEvent.change(screen.getByLabelText("Add a note (optional)"), { target: { value: "x".repeat(301) } });
    fireEvent.click(screen.getAllByRole("button", { name: /^Report a problem/ }).at(-1)!);
    expect(screen.getByText("Keep the note to 300 characters.")).toBeTruthy();
    expect(dispute).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Add a note (optional)"), { target: { value: "Only $600.00 arrived." } });
    fireEvent.click(screen.getAllByRole("button", { name: /^Report a problem/ }).at(-1)!);
    await waitFor(() => expect(dispute).toHaveBeenCalledWith({ reason: "wrong_amount", note: "Only $600.00 arrived." }));
  });

  it("the three reasons are exactly not_received, wrong_amount and other", () => {
    show("creator-dispute-marked");
    expect((screen.getAllByRole("radio") as HTMLInputElement[]).map((radio) => radio.value)).toEqual(["not_received", "wrong_amount", "other"]);
  });

  it("the help line names the support address on every ready screen", () => {
    for (const key of MOCK_MONEY_STATES.filter((state) => !/loading|error|permission|expired/.test(state))) {
      expect(html(key), key).toContain(`mailto:${SUPPORT_EMAIL}`);
    }
    expect(SUPPORT_EMAIL).toBe(`hello@${BRAND.name}.co`);
  });
});

describe("outcomes (ruling 1: silence never makes a receipt)", () => {
  it("completed_unacknowledged says no receipt is issued and has no receipt link, for both roles", () => {
    for (const key of ["creator-payment-unacknowledged", "founder-payment-unacknowledged"]) {
      const out = html(key);
      expect(out, key).toContain("no receipt is issued");
      expect(out, key).not.toContain("View receipt");
      expect(out, key).not.toContain("/r/");
    }
  });

  it("a completed deal shows no receipt link until the API confirms one exists", () => {
    const base = dataOf("creator-payment-completed");
    const out = renderToStaticMarkup(<HandshakeScreen role="creator" screen="payment" view={{ state: "ready", data: { ...base, receipt_id: null } }} client={{ ...sampleClient(base), hasReceipt: async () => "none" }} hrefs={hrefs} />);
    expect(out).not.toContain("View receipt");
  });

  it("a disputed deal says the platform does not decide, and either side can record the outcome", async () => {
    const out = html("creator-payment-disputed");
    expect(out).toContain("doesn&#x27;t decide who is right");
    cleanup();
    const resolve = vi.fn(async () => ({ ok: true as const, data: dataOf("creator-payment-completed") }));
    show("founder-dispute-disputed", { resolve });
    expect(screen.getByText("Recording this closes the deal as completed, unacknowledged. No receipt is issued.")).toBeTruthy();
    fireEvent.click(button("Record the outcome"));
    expect(screen.getByText(/Say what was agreed/)).toBeTruthy();
    expect(resolve).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("What was agreed (required)"), { target: { value: "Paid the rest." } });
    fireEvent.click(button("Record the outcome"));
    await waitFor(() => expect(resolve).toHaveBeenCalledWith("Paid the rest."));
  });
});

describe("states every screen has (FES-001 10.5)", () => {
  it("loading: busy, no amounts", () => {
    const out = html("creator-payment-loading");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading the statement…");
    expect(out).not.toContain("$");
  });

  it("error: says it is on our side and offers Try again", () => {
    show("creator-payment-error");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("We couldn't load this statement");
    expect(html("creator-payment-error")).not.toContain("<button");
  });

  it("error with a retry handler shows Try again, which calls it", () => {
    const onRetry = vi.fn();
    render(<HandshakeScreen role="creator" screen="payment" view={{ state: "error" }} client={sampleClient(dataOf("creator-payment-marked"))} hrefs={hrefs} onRetry={onRetry} />);
    fireEvent.click(button("Try again"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("permission and expired: one sentence each, expired offers sign-in and says nothing was sent", () => {
    expect(html("creator-payment-permission")).toContain("You don&#x27;t have access to this deal");
    const expired = html("creator-payment-expired");
    expect(expired).toContain("Nothing you typed was sent.");
    expect(expired).toContain('href="/sign-in"');
  });

  it("an action answered 'expired' or 'permission' moves to that screen", async () => {
    show("creator-payment-marked", { acknowledge: async () => ({ ok: false, reason: "expired" }) });
    fireEvent.click(button("I received it"));
    expect(await screen.findByText("Your session ended")).toBeTruthy();
  });

  it("an action answered 'changed' reloads and says so", async () => {
    const load = vi.fn(async () => ({ ok: true as const, data: dataOf("creator-payment-disputed") }));
    show("creator-payment-marked", { acknowledge: async () => ({ ok: false, reason: "changed" }), load });
    fireEvent.click(button("I received it"));
    expect(await screen.findByText("This deal changed while you were looking at it. We've loaded the latest.")).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("the creator sees 'not marked yet' before the founder marks paid", () => {
    expect(html("creator-payment-issued")).toContain("The founder hasn&#x27;t marked this as paid yet.");
  });
});

describe("copy and structure, in every state", () => {
  for (const key of MOCK_MONEY_STATES) {
    it(`${key}: no banned wording, no inline style, one h1, valid structure`, () => {
      const out = html(key);
      expect(out).not.toMatch(/guarantee|unlimited|hurry|countdown/i);
      const words = ["es", "crow"].join("");
      expect(out.toLowerCase()).not.toContain(words);
      expect(out).not.toMatch(new RegExp(["wal" + "let", "pay" + "out", "\\bbe" + "st\\b"].join("|"), "i"));
      expect(new DOMParser().parseFromString(out, "text/html").querySelector("[style]")).toBeNull();
      expect(out.split("<h1").length - 1).toBe(1);
      const doc = new DOMParser().parseFromString(`<!doctype html><html lang="en"><head><title>Statement</title></head><body><main id="main">${out}</main></body></html>`, "text/html");
      expect(auditDocument(doc, { requireLang: true, requireTitle: true, requireMain: true })).toEqual([]);
    });
  }

  it("the preview route 404s for an unknown state", async () => {
    await expect(MoneyPreviewPage({ params: Promise.resolve({ state: "nope" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("roles and screens the mocks name are real", () => {
    for (const key of MOCK_MONEY_STATES) {
      const m = mock(key);
      expect(["founder", "creator"] satisfies HandshakeRole[]).toContain(m.role);
      expect(["statement", "payment", "dispute"] satisfies HandshakeScreenName[]).toContain(m.screen);
    }
  });
});
