import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import InvitePreviewPage from "@/app/preview/invite/[state]/page";
import { AcceptView } from "./accept-view";
import { findMockAccept, MOCK_ACCEPT_STATES, SAMPLE_PREVIEW } from "./mock-invites";
import type { AcceptActions, AcceptView as View } from "./invite-types";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const view = (state: string): View => findMockAccept(state)!;
const actions = (over: Partial<AcceptActions> = {}): AcceptActions => ({
  accept: vi.fn(async () => ({ ok: true as const })),
  decline: vi.fn(async () => ({ ok: true as const })),
  sendSignInLink: vi.fn(async () => ({ ok: true as const })),
  ...over,
});
const html = (state: string) => renderToStaticMarkup(<AcceptView view={view(state)} actions={actions()} />);
// A button that can show a busy label has both labels in its markup (one hidden), so match the start of its name.
const button = (name: RegExp | string) =>
  screen.getByRole("button", { name: typeof name === "string" ? new RegExp(`^${name}`) : name }) as HTMLButtonElement;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the terms come before Accept, in full", () => {
  const out = html("signed-in");

  it("shows base fee, maximum total, deliverables, due date, rights, payment and every bonus condition", () => {
    for (const text of ["Base fee", "$350", "Maximum total", "$500", "What you&#x27;ll make", "1 × Video", "Sat 19 Dec 2026", "Usage rights", "Payment", "7 days after the statement", "Bonus conditions", "Bonus on views starts at 1,000 views.", "5,000 views", "$50", "20,000 views", "$150", "capped at"]) {
      expect(out, text).toContain(text);
    }
  });

  it("states how views count without the banned word 'best' (ruling 12)", () => {
    expect(out).toContain("Only your highest-viewed deliverable counts toward views.");
    expect(out).not.toMatch(/\bbest\b/i);
  });

  it("puts the terms above the Accept button in the document, and states no fee and direct payment", () => {
    expect(out.indexOf("Base fee")).toBeLessThan(out.indexOf("Accept invite"));
    expect(out.indexOf("Bonus conditions")).toBeLessThan(out.indexOf("Accept invite"));
    expect(out).toContain("You pay nothing to accept.");
    expect(out).toContain("The founder pays you directly.");
  });

  it("hides nothing behind a disclosure, accordion or tooltip", () => {
    expect(out).not.toContain("<details");
    expect(out).not.toContain("aria-expanded");
    expect(out).not.toContain("title=");
  });

  it("has one h1, exactly one ink button, no application, board link or pitch", () => {
    expect(out.split("<h1").length - 1).toBe(1);
    expect(out.split("text-on-primary").length - 1).toBe(1);
    expect(out).not.toMatch(/href="\/offers/);
    expect(out).not.toMatch(/pitch|apply/i);
  });

  it("states the base fee is never gated on views for UGC production", () => {
    const ugc: View = { state: "valid", session: "signed_in", preview: { ...SAMPLE_PREVIEW, deliverableType: "ugc_production" } };
    const out2 = renderToStaticMarkup(<AcceptView view={ugc} actions={actions()} />);
    expect(out2).toContain("Views and results never change the base fee.");
    expect(out2).not.toContain("Bonus on views");
  });

  it("never discloses the full invited address", () => {
    for (const state of MOCK_ACCEPT_STATES) expect(html(state)).not.toMatch(/[A-Za-z0-9]@example\.com/);
  });
});

describe("accepting", () => {
  it("one press accepts, then says what is next and moves focus to the heading", async () => {
    const a = actions();
    render(<AcceptView view={view("signed-in")} actions={a} />);
    fireEvent.click(button("Accept invite"));
    expect(await screen.findByRole("heading", { level: 1, name: "Invite accepted. Confirm the terms before you start work." })).toBeTruthy();
    expect(a.accept).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(document.activeElement?.id).toBe("invite-heading"));
    expect(screen.getByRole("link", { name: "Review and confirm terms" })).toBeTruthy();
  });

  it("ignores a double press while the first is in flight", async () => {
    let finish: (value: { ok: true }) => void = () => {};
    const a = actions({ accept: vi.fn(() => new Promise<{ ok: true }>((resolve) => (finish = resolve))) });
    render(<AcceptView view={view("signed-in")} actions={a} />);
    fireEvent.click(button(/Accept invite/));
    fireEvent.click(button(/Accept invite/));
    expect(a.accept).toHaveBeenCalledTimes(1);
    finish({ ok: true });
    await screen.findByRole("heading", { level: 1 });
  });

  it("a failed accept says so, keeps the terms and the button, and does not claim acceptance", async () => {
    render(<AcceptView view={view("signed-in")} actions={actions({ accept: async () => ({ ok: false, reason: "error" }) })} />);
    fireEvent.click(button("Accept invite"));
    expect((await screen.findByRole("alert")).textContent).toContain("We couldn't accept your invite.");
    expect(screen.getByText("Base fee")).toBeTruthy();
    expect(button("Accept invite").disabled).toBe(false);
  });

  it("a link that closed meanwhile shows the one closed answer", async () => {
    render(<AcceptView view={view("signed-in")} actions={actions({ accept: async () => ({ ok: false, reason: "closed" }) })} />);
    fireEvent.click(button("Accept invite"));
    expect(await screen.findByText("Ask the founder for a new link.")).toBeTruthy();
  });

  it("offline: says so and disables accepting, and queues nothing", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const a = actions();
    render(<AcceptView view={view("signed-in")} actions={a} />);
    expect(screen.getByText("You're offline. Reconnect to accept this invite.")).toBeTruthy();
    expect(button(/Accept invite/).disabled).toBe(true);
    fireEvent.click(button(/Accept invite/));
    expect(a.accept).not.toHaveBeenCalled();
  });
});

describe("signed out and wrong account", () => {
  it("signed out: the one button sends a sign-in link, there is no email field, and nothing is accepted", async () => {
    const a = actions();
    render(<AcceptView view={view("signed-out")} actions={a} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Accept invite/ })).toBeNull();
    expect(screen.getByText("We'll send it to j***@example.com.")).toBeTruthy();
    fireEvent.click(button(/Send me a sign-in link/));
    expect(await screen.findByRole("heading", { level: 1, name: "We sent a sign-in link to j***@example.com. It works for 15 minutes." })).toBeTruthy();
    expect(a.accept).not.toHaveBeenCalled();
    expect(screen.getByText("Wrong email? Ask the founder to send a new invite.")).toBeTruthy();
  });

  it("wrong account: names the masked address only, offers Switch account, no override", () => {
    render(<AcceptView view={view("wrong-account")} actions={actions()} />);
    expect(screen.getByText("This invitation was sent to j***@example.com. You're signed in with another account.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Switch account" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Accept invite/ })).toBeNull();
  });
});

describe("declining", () => {
  it("asks first, with the consequence; Cancel returns focus to the Decline link; confirming declines", async () => {
    const a = actions();
    render(<AcceptView view={view("signed-in")} actions={a} />);
    fireEvent.click(button("Decline invite"));
    expect(screen.getByRole("heading", { name: "Decline this invite?" })).toBeTruthy();
    expect(screen.getByText("You won't be able to accept this link afterwards.")).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Decline this invite?"));
    fireEvent.click(button("Cancel"));
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Decline invite"));
    expect(a.decline).not.toHaveBeenCalled();
    fireEvent.click(button("Decline invite"));
    fireEvent.click(screen.getAllByRole("button", { name: /^Decline invite/ }).at(-1)!);
    expect(await screen.findByRole("heading", { level: 1, name: "Invite declined. No work is expected from you." })).toBeTruthy();
    expect(a.decline).toHaveBeenCalledTimes(1);
  });
});

describe("every other state", () => {
  it("closed: one sentence for expired, revoked, used and unknown, with no action", () => {
    const out = html("closed");
    expect(out).toContain("This invitation is no longer open");
    expect(out).toContain("Ask the founder for a new link.");
    expect(out).not.toContain("<button");
    expect(out).not.toContain("<a ");
  });

  it("the founder-authorised answers say why; a changed invite never substitutes terms", () => {
    expect(html("expired-known")).toContain("This invitation expired on Mon 14 Dec 2026.");
    expect(html("revoked-known")).toContain("You cancelled this invitation.");
    const changed = html("changed");
    expect(changed).toContain("This invite is no longer current. Ask the founder for a new link.");
    expect(changed).not.toContain("Base fee");
  });

  it("already accepted: goes to the deal, with no second accept", () => {
    const out = html("already-accepted");
    expect(out).toContain("You&#x27;ve already accepted this invitation.");
    expect(out).toContain('href="/creator/deals"');
    expect(out).not.toContain("Accept invite");
  });

  it("unavailable: says the deal cannot be accepted now and offers Try again", () => {
    const out = html("unavailable");
    expect(out).toContain("This deal isn&#x27;t available to accept right now.");
    expect(out).toContain("Try again");
  });

  it("loading: busy, no amounts guessed", () => {
    const out = html("loading");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading your invite…");
    expect(out).not.toContain("$");
  });
});

describe("copy and structure, in every state", () => {
  for (const state of MOCK_ACCEPT_STATES) {
    it(`${state}: no banned wording, no inline style, one h1, valid structure`, () => {
      const out = html(state);
      expect(out).not.toMatch(/guarantee|unlimited|hurry|expires in|countdown/i);
      expect(new DOMParser().parseFromString(out, "text/html").querySelector("[style]")).toBeNull();
      expect(out.split("<h1").length - 1).toBe(1);
      const doc = new DOMParser().parseFromString(`<!doctype html><html lang="en"><head><title>Invite</title></head><body><main id="main">${out}</main></body></html>`, "text/html");
      expect(auditDocument(doc, { requireLang: true, requireTitle: true, requireMain: true })).toEqual([]);
    });
  }

  it("the preview route 404s for an unknown state", async () => {
    await expect(InvitePreviewPage({ params: Promise.resolve({ state: "nope" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
