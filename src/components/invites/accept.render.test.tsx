import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import InvitePreviewPage from "@/app/preview/invite/[state]/page";
import { AcceptView } from "./accept-view";
import { findMockAccept, MOCK_ACCEPT_STATES, SAMPLE_PREVIEW } from "./mock-invites";
import type { AcceptActions, AcceptResult, AcceptView as View } from "./invite-types";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const view = (state: string): View => findMockAccept(state)!;
const actions = (over: Partial<AcceptActions> = {}): AcceptActions => ({
  accept: vi.fn(async (): Promise<AcceptResult> => ({ ok: true, dealHref: "/creator/deals/deal-1" })),
  decline: vi.fn(async () => ({ ok: true as const })),
  signInHref: "/sign-in?returnTo=%2Finvite%2Fsample",
  requestSignInLink: vi.fn(async () => ({ ok: true as const })),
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
    for (const text of ["Base fee", "$350", "Maximum total", "$500", "What you&#x27;ll make", "Deliverable 1", "14 days after you confirm the terms", "Usage rights", "The founder can repost your content on their own accounts.", "Payment", "The founder pays you directly, after the deal is complete.", "Bonus conditions", "Bonus on views starts at 1,000 views.", "5,000 views", "$50", "20,000 views", "$150", "capped at"]) {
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

  it("with no bonus ladders, says the base fee is the whole payment; with no rights, says there are none", () => {
    const bare: View = {
      state: "valid",
      session: "signed_in",
      preview: { ...SAMPLE_PREVIEW, terms: { ...SAMPLE_PREVIEW.terms, bonus: { capCents: 0 } }, rights: { organicRepost: false, paidAdsDays: 0, sparkCode: false, crossPost: false, collabPost: false } },
    };
    const out2 = renderToStaticMarkup(<AcceptView view={bare} actions={actions()} />);
    expect(out2).toContain("There are no bonus conditions. The base fee is the whole payment.");
    expect(out2).toContain("The founder gets no usage rights.");
  });

  it("lists every right the offer grants, with the ad days, and a batch payment schedule", () => {
    const rich: View = {
      state: "valid",
      session: "signed_in",
      preview: { ...SAMPLE_PREVIEW, payment: "batch", rights: { organicRepost: true, paidAdsDays: 30, sparkCode: true, crossPost: true, collabPost: true } },
    };
    const out2 = renderToStaticMarkup(<AcceptView view={rich} actions={actions()} />);
    for (const text of ["repost your content", "as ads for 30 days", "Spark code", "cross-post", "collab post", "in a batch after the deal is complete"]) expect(out2, text).toContain(text);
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
    expect(screen.getByRole("link", { name: "Review and confirm terms" }).getAttribute("href")).toBe("/creator/deals/deal-1");
  });

  it("ignores a double press while the first is in flight", async () => {
    let finish: (value: AcceptResult) => void = () => {};
    const a = actions({ accept: vi.fn(() => new Promise<AcceptResult>((resolve) => (finish = resolve))) });
    render(<AcceptView view={view("signed-in")} actions={a} />);
    fireEvent.click(button(/Accept invite/));
    fireEvent.click(button(/Accept invite/));
    expect(a.accept).toHaveBeenCalledTimes(1);
    finish({ ok: true, dealHref: "/creator/deals/deal-1" });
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
  it("signed out: one button that asks for an emailed link, no email field, no accept, nothing sent on opening", () => {
    const a = actions();
    render(<AcceptView view={view("signed-out")} actions={a} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Accept invite/ })).toBeNull();
    expect(screen.getByText("Sign in with the address this invitation was sent to: j***@example.com.")).toBeTruthy();
    expect(button("Email me a sign-in link")).toBeTruthy();
    expect(a.requestSignInLink).not.toHaveBeenCalled();
    expect(a.accept).not.toHaveBeenCalled();
  });

  it("pressing it asks once, then says a link is on its way and offers to send it again", async () => {
    const a = actions();
    render(<AcceptView view={view("signed-out")} actions={a} />);
    fireEvent.click(button("Email me a sign-in link"));
    expect(await screen.findByRole("heading", { level: 1, name: "Check your email" })).toBeTruthy();
    expect(a.requestSignInLink).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toBe("If you can sign in with j***@example.com, a link is on its way. Open it to come back to this invitation.");
    fireEvent.click(button("Send it again"));
    await waitFor(() => expect(a.requestSignInLink).toHaveBeenCalledTimes(2));
    expect(a.accept).not.toHaveBeenCalled();
  });

  it("a failed request stays on the screen with a retry note, and never says the invitation is closed", async () => {
    const requestSignInLink = vi.fn().mockResolvedValueOnce({ ok: false, reason: "network" }).mockResolvedValueOnce({ ok: true });
    render(<AcceptView view={view("signed-out")} actions={actions({ requestSignInLink })} />);
    fireEvent.click(button("Email me a sign-in link"));
    expect(await screen.findByText("We couldn't send the link. Check your connection and try again.")).toBeTruthy();
    expect(screen.queryByText("Check your email")).toBeNull();
    fireEvent.click(button("Email me a sign-in link"));
    expect(await screen.findByRole("heading", { level: 1, name: "Check your email" })).toBeTruthy();
  });

  it("the sent state (preview) states no token fact and names no one when no address is known", () => {
    const out = html("sign-in-sent");
    expect(out).toContain("Check your email");
    expect(out).not.toMatch(/expired|revoked|closed|not open/i);
    expect(renderToStaticMarkup(<AcceptView view={{ state: "sign_in_sent", preview: { ...SAMPLE_PREVIEW, invitedAddress: null } }} actions={actions()} />)).toContain("the address this invitation was sent to");
  });

  it("wrong account: names the masked address only, offers Switch account, no override", () => {
    render(<AcceptView view={view("wrong-account")} actions={actions()} />);
    expect(screen.getByText("This invitation was sent to j***@example.com. You're signed in with another account.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Switch account" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Accept invite/ })).toBeNull();
  });
});

describe("a creator with no profile yet", () => {
  const needs = (fields: readonly ("display_name" | "adult_attested")[]): AcceptResult => ({ ok: false, reason: "needs_profile", fields });

  it("is asked for a name and the 18+ line only after the server says so, then accepts with them", async () => {
    const accept = vi.fn().mockResolvedValueOnce(needs(["display_name", "adult_attested"])).mockResolvedValueOnce({ ok: true, dealHref: "/creator/deals/deal-1" });
    render(<AcceptView view={view("signed-in")} actions={actions({ accept })} />);
    expect(screen.queryByLabelText("Your name")).toBeNull();
    fireEvent.click(button("Accept invite"));
    const name = await screen.findByLabelText("Your name");
    fireEvent.click(button("Accept invite"));
    expect(accept).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Check the highlighted fields.")).toBeTruthy();
    fireEvent.change(name, { target: { value: "Dana Lee" } });
    fireEvent.click(screen.getByLabelText("I'm 18 or older."));
    fireEvent.click(button("Accept invite"));
    expect(await screen.findByRole("heading", { level: 1, name: "Invite accepted. Confirm the terms before you start work." })).toBeTruthy();
    expect(accept).toHaveBeenLastCalledWith({ displayName: "Dana Lee", adultAttested: true });
  });

  it("asks only for the field the server named", async () => {
    render(<AcceptView view={view("signed-in")} actions={actions({ accept: async () => needs(["adult_attested"]) })} />);
    fireEvent.click(button("Accept invite"));
    expect(await screen.findByLabelText("I'm 18 or older.")).toBeTruthy();
    expect(screen.queryByLabelText("Your name")).toBeNull();
  });
});

describe("answers that arrive after the press", () => {
  it("wrong account shows the masked address and Switch account, with no accept", async () => {
    render(<AcceptView view={view("signed-in")} actions={actions({ accept: async () => ({ ok: false, reason: "wrong_account" }) })} />);
    fireEvent.click(button("Accept invite"));
    expect(await screen.findByText("This invitation was sent to j***@example.com. You're signed in with another account.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Accept invite/ })).toBeNull();
  });

  it("an offer that cannot take another creator shows the unavailable screen", async () => {
    render(<AcceptView view={view("signed-in")} actions={actions({ accept: async () => ({ ok: false, reason: "unavailable" }) })} />);
    fireEvent.click(button("Accept invite"));
    expect(await screen.findByText("This deal isn't available to accept right now.")).toBeTruthy();
  });

  it("a lost connection says so, keeps the terms and the button", async () => {
    render(<AcceptView view={view("signed-in")} actions={actions({ accept: async () => ({ ok: false, reason: "network" }) })} />);
    fireEvent.click(button("Accept invite"));
    expect((await screen.findByRole("alert")).textContent).toContain("We couldn't accept your invite.");
    expect(button("Accept invite").disabled).toBe(false);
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

  it("load failed: says it is on our side, offers Try again, shows no terms", () => {
    const out = html("load-failed");
    expect(out).toContain("We couldn&#x27;t open this invitation");
    expect(out).toContain("Try again");
    expect(out).not.toContain("Base fee");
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
