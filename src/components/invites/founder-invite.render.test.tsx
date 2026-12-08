import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import FounderInvitePreviewPage from "@/app/preview/founder-invite/[state]/page";
import { FounderInviteView } from "./founder-invite-view";
import { findMockFounder, MOCK_FOUNDER_STATES, sampleFounderActions } from "./mock-invites";
import type { FounderActions, FounderInviteView as View } from "./invite-types";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const view = (state: string): View => findMockFounder(state)!;
const actions = (over: Partial<FounderActions> = {}): FounderActions => ({
  create: vi.fn(sampleFounderActions.create),
  resend: vi.fn(sampleFounderActions.resend),
  revoke: vi.fn(sampleFounderActions.revoke),
  ...over,
});
const html = (state: string) => renderToStaticMarkup(<FounderInviteView view={view(state)} actions={actions()} />);
const send = () => screen.getByRole("button", { name: /^Send invite/ }) as HTMLButtonElement;
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the form", () => {
  it("shows the terms the creator will see, one ink button, an email field with the right keyboard", () => {
    const out = html("ready");
    expect(out).toContain("Send an invite");
    expect(out).toContain("Base fee");
    expect(out).toContain("Bonus conditions");
    expect(out.split("text-on-primary").length - 1).toBe(1);
    expect(out).toContain('type="email"');
    expect(out).toContain('inputMode="email"');
    expect(out).toContain('autoComplete="email"');
    expect(out).toContain("They&#x27;ll sign in to accept.");
  });

  it("an empty or malformed address is refused in words, focus goes to the field, nothing is sent", () => {
    const a = actions();
    render(<FounderInviteView view={view("ready")} actions={a} />);
    fireEvent.click(send());
    expect(screen.getByText("Enter the creator's email address.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Creator email"));
    type("Creator email", "not-an-email");
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    fireEvent.click(send());
    expect(a.create).not.toHaveBeenCalled();
  });

  it("a note over the limit is refused and keeps what was typed", () => {
    const a = actions();
    render(<FounderInviteView view={view("ready")} actions={a} />);
    type("Creator email", "dana@example.com");
    type(/A note to the creator/, "x".repeat(501));
    fireEvent.click(send());
    expect(screen.getByText("Keep the note to 500 characters.")).toBeTruthy();
    expect(a.create).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Creator email") as HTMLInputElement).value).toBe("dana@example.com");
  });
});

describe("creating an invite", () => {
  it("sends the trimmed address and note, then lists the invite, and says only that email delivery is being checked", async () => {
    const a = actions();
    render(<FounderInviteView view={view("ready")} actions={a} />);
    type("Creator email", "  dana@example.com ");
    type(/A note to the creator/, "  Hello  ");
    fireEvent.click(send());
    expect(await screen.findByText("Invite created. We're still checking email delivery.")).toBeTruthy();
    expect(a.create).toHaveBeenCalledExactlyOnceWith({ email: "dana@example.com", note: "Hello" });
    expect(screen.getByText("dana@example.com")).toBeTruthy();
    expect(screen.queryByText(/Invite sent to/)).toBeNull();
    expect((screen.getByLabelText("Creator email") as HTMLInputElement).value).toBe("");
  });

  it("says Sent only when the server reports the email went out", async () => {
    const a = actions({ create: async ({ email }) => ({ ok: true, invite: { inviteId: "x", status: "pending", inviteeEmail: email, expiresAt: "2026-12-14T09:00:00.000Z", sendCount: 1, maxSends: 3, createdAt: "2026-12-07T09:00:00.000Z", delivery: "sent" } }) });
    render(<FounderInviteView view={view("ready")} actions={a} />);
    type("Creator email", "dana@example.com");
    fireEvent.click(send());
    expect(await screen.findByText("Invite sent to dana@example.com.")).toBeTruthy();
  });

  it("a double press creates one invite", async () => {
    let finish: (value: Awaited<ReturnType<FounderActions["create"]>>) => void = () => {};
    const a = actions({ create: vi.fn(() => new Promise<Awaited<ReturnType<FounderActions["create"]>>>((resolve) => (finish = resolve))) });
    render(<FounderInviteView view={view("ready")} actions={a} />);
    type("Creator email", "dana@example.com");
    fireEvent.click(send());
    fireEvent.click(send());
    expect(a.create).toHaveBeenCalledTimes(1);
    finish({ ok: false, reason: "error" });
    await screen.findByText("We couldn't send the invite. Your details are still here.");
  });

  it("a failure keeps the details and offers Try again", async () => {
    render(<FounderInviteView view={view("ready")} actions={actions({ create: async () => ({ ok: false, reason: "error" }) })} />);
    type("Creator email", "dana@example.com");
    fireEvent.click(send());
    expect((await screen.findByRole("alert")).textContent).toContain("Your details are still here.");
    expect((screen.getByLabelText("Creator email") as HTMLInputElement).value).toBe("dana@example.com");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("a duplicate points to the existing invite", async () => {
    render(<FounderInviteView view={view("with-invites")} actions={actions()} />);
    type("Creator email", "taken@example.com");
    fireEvent.click(send());
    expect(await screen.findByText("An invite already exists for this email.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View invite" }));
    expect(document.activeElement?.textContent).toBe("Invites");
  });

  it("no capacity from the server swaps the form for the reason and a way to the passes", async () => {
    render(<FounderInviteView view={view("ready")} actions={actions({ create: async () => ({ ok: false, reason: "no_capacity" }) })} />);
    type("Creator email", "dana@example.com");
    fireEvent.click(send());
    expect(await screen.findByText("This pass has no available deal capacity.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "View passes" }).getAttribute("href")).toBe("/pricing");
    expect(screen.queryByLabelText("Creator email")).toBeNull();
  });

  it("offline: says so, blocks sending, queues nothing", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const a = actions();
    render(<FounderInviteView view={view("ready")} actions={a} />);
    expect(screen.getByText("Reconnect to send the invite.")).toBeTruthy();
    expect(send().disabled).toBe(true);
  });
});

describe("invite status, link, resend and revoke", () => {
  it("shows a label for each status", () => {
    const out = html("with-invites");
    for (const text of ["Waiting for the creator", "Invite accepted", "Declined by the creator", "Invite cancelled", "Invite expired"]) expect(out).toContain(text);
    expect(out).toContain("Expired Tue 1 Dec 2026");
  });

  it("copy link appears only for an open invite the server gave a link for, and the link text is not printed", () => {
    render(<FounderInviteView view={view("with-invites")} actions={actions()} />);
    expect(screen.getAllByRole("button", { name: /Copy link/ })).toHaveLength(1);
    expect(document.body.textContent).not.toContain("sample-link-not-real");
    cleanup();
    render(<FounderInviteView view={view("ready")} actions={actions()} />);
    expect(screen.queryByRole("button", { name: /Copy link/ })).toBeNull();
  });

  it("an invite at its send limit offers no resend and says why; a failed delivery says so", () => {
    render(<FounderInviteView view={view("with-invites")} actions={actions()} />);
    expect(screen.getByText("This invite has been sent the most times it can be.")).toBeTruthy();
    expect(screen.getByText("Invite created, but the email wasn't sent.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Send again/ })).toHaveLength(1);
  });

  it("resend updates the count and confirms", async () => {
    const a = actions();
    render(<FounderInviteView view={view("with-invites")} actions={a} />);
    fireEvent.click(screen.getByRole("button", { name: /^Send again/ }));
    expect(await screen.findByText("Sent again.")).toBeTruthy();
    expect(a.resend).toHaveBeenCalledExactlyOnceWith("inv-1");
  });

  it("revoke asks first with the consequence; keeping returns focus; confirming cancels it and keeps the record", async () => {
    const a = actions();
    render(<FounderInviteView view={view("with-invites")} actions={a} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Cancel invite" })[0]!);
    expect(screen.getByRole("heading", { name: "Cancel this invite?" })).toBeTruthy();
    expect(screen.getByText(/We keep a record that you cancelled it./)).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Cancel this invite?"));
    fireEvent.click(screen.getByRole("button", { name: "Keep invite" }));
    expect(a.revoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Cancel invite" })[0]!);
    fireEvent.click(within(screen.getByRole("region", { name: "Cancel this invite?" })).getByRole("button", { name: /^Cancel invite/ }));
    expect(await screen.findByText("Invite cancelled.")).toBeTruthy();
    expect(a.revoke).toHaveBeenCalledExactlyOnceWith("inv-1");
  });

  it("an accepted invite links to the deal", () => {
    render(<FounderInviteView view={view("with-invites")} actions={actions()} />);
    expect(screen.getByRole("link", { name: "View deal" }).getAttribute("href")).toBe("/founder/deals/sample/deliverables/1");
  });
});

describe("empty, loading, denied and no capacity", () => {
  it("no offer: says to create one, with one action", () => {
    const out = html("empty-offer");
    expect(out).toContain("Create an offer before inviting a creator.");
    expect(out).toContain('href="/founder/offers/new"');
    expect(out).not.toContain("<form");
  });

  it("loading is busy, with no send", () => {
    const out = html("loading");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading your offer…");
    expect(out).not.toContain("<form");
  });

  it("denied says so and goes to the offers", () => {
    const out = html("denied");
    expect(out).toContain("You can&#x27;t send invites for this offer.");
    expect(out).toContain('href="/founder/offers"');
  });

  it("no capacity from the start shows the reason in place of the form", () => {
    const out = html("no-capacity");
    expect(out).toContain("This pass has no available deal capacity.");
    expect(out).not.toContain("<form");
  });
});

describe("copy and structure, in every state", () => {
  for (const state of MOCK_FOUNDER_STATES) {
    it(`${state}: no banned wording, no inline style, one h1, valid structure`, () => {
      const out = html(state);
      expect(out).not.toMatch(/guarantee|unlimited|bulk|import/i);
      expect(new DOMParser().parseFromString(out, "text/html").querySelector("[style]")).toBeNull();
      expect(out.split("<h1").length - 1).toBe(1);
      const doc = new DOMParser().parseFromString(`<!doctype html><html lang="en"><head><title>Invite</title></head><body><main id="main">${out}</main></body></html>`, "text/html");
      expect(auditDocument(doc, { requireLang: true, requireTitle: true, requireMain: true })).toEqual([]);
    });
  }

  it("the preview route 404s for an unknown state", async () => {
    await expect(FounderInvitePreviewPage({ params: Promise.resolve({ state: "nope" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("states that come from the real server", () => {
  it("not live: says the offer can't take invites, with no form and a way back", () => {
    const out = html("not-live");
    expect(out).toContain("This offer can&#x27;t take invites right now");
    expect(out).not.toContain('type="email"');
    expect(out).toContain('href="/founder/offers"');
  });

  it("load failed: says it is on our side and offers Try again, with no terms", () => {
    const out = html("load-failed");
    expect(out).toContain("We couldn&#x27;t open this page");
    expect(out).toContain("Try again");
    expect(out).not.toContain("Base fee");
  });

  it("the summary states the offer's own terms and does not invent a payment schedule", () => {
    const out = html("ready");
    expect(out).toContain("Base fee");
    expect(out).toContain("$350");
    expect(out).toContain("1 deliverable");
    expect(out).toContain("You can repost the content on your own accounts.");
    expect(out).toContain("The creator sees the payment schedule on their own screen.");
  });

  it("delivery: 'Email sent.' only when the server says sent; otherwise it says it is still checking; not_sent says so", () => {
    render(<FounderInviteView view={view("with-invites")} actions={actions()} />);
    expect(screen.getAllByText("Email sent.").length).toBeGreaterThan(0);
    cleanup();
    const offer = (view("ready") as Extract<View, { state: "ready" }>).offer;
    const row = { expiresAt: "2026-12-14T09:00:00.000Z", sendCount: 1, maxSends: 3, createdAt: "2026-12-07T09:00:00.000Z", status: "pending" as const };
    render(
      <FounderInviteView
        view={{
          state: "ready",
          offer,
          capacity: "available",
          invites: [
            { ...row, inviteId: "a", inviteeEmail: "a@example.com", delivery: "unknown" },
            { ...row, inviteId: "b", inviteeEmail: "b@example.com", delivery: "not_sent" },
          ],
        }}
        actions={actions()}
      />,
    );
    expect(screen.queryByText("Email sent.")).toBeNull();
    expect(screen.getByText("We're still checking email delivery.")).toBeTruthy();
    expect(screen.getByText("The email wasn't sent. The address can't receive invitations.")).toBeTruthy();
  });

  it("an offer that uses promo codes: the field appears when the server asks, and the code is sent with the retry", async () => {
    const a = actions();
    render(<FounderInviteView view={view("ready")} actions={a} />);
    expect(screen.queryByLabelText("Promo code for this creator")).toBeNull();
    type("Creator email", "promo@example.com");
    fireEvent.click(send());
    const field = await screen.findByLabelText("Promo code for this creator");
    expect(screen.getByText("This offer uses a promo code for each creator. Enter the one you created for this creator.")).toBeTruthy();
    fireEvent.click(send());
    expect(a.create).toHaveBeenCalledTimes(1);
    fireEvent.change(field, { target: { value: "DANA10" } });
    fireEvent.click(send());
    await waitFor(() => expect(a.create).toHaveBeenCalledTimes(2));
    expect(a.create).toHaveBeenLastCalledWith({ email: "promo@example.com", note: null, promoCode: "DANA10" });
  });

  it("a promo code the server refuses is shown in the server's words", async () => {
    render(<FounderInviteView view={view("ready")} actions={actions({ create: async () => ({ ok: false, reason: "invalid_promo", message: "That promo code is already used on another of your deals." }) })} />);
    type("Creator email", "dana@example.com");
    fireEvent.click(send());
    expect(await screen.findByText("That promo code is already used on another of your deals.")).toBeTruthy();
  });
});
