import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AcceptView } from "@/components/invites/accept-view";
import { findMockAccept, sampleAcceptActions, sampleNeedsProfileActions } from "@/components/invites/mock-invites";
import { PricingView } from "@/components/pricing/pricing-view";
import { findMockPricing } from "@/components/pricing/mock-pricing";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined, push: () => undefined }) }));

// Keyboard order, without a browser: the tab order of a page is its focusable elements in document order, so this lists
// them, checks none jumps the queue with a positive tabindex, and checks each has a name a screen reader can say.
// What jsdom cannot do (a real Tab or Enter press, the focus ring, a screen reader) is NOT RUN here; see the PR.
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

function tabOrder(root: HTMLElement): string[] {
  const nodes = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((node) => !node.hasAttribute("disabled") && node.getAttribute("tabindex") !== "-1" && node.getAttribute("aria-hidden") !== "true");
  for (const node of nodes) expect(Number(node.getAttribute("tabindex") ?? 0), `${node.outerHTML.slice(0, 60)} has a positive tabindex`).toBeLessThanOrEqual(0);
  return nodes.map((node) => {
    const by = node.getAttribute("aria-labelledby");
    const referenced = by ? by.split(" ").map((id) => root.ownerDocument.getElementById(id)?.textContent ?? "").join(" ") : null;
    const labelled = node.getAttribute("aria-label") ?? referenced ?? (node.id ? root.querySelector(`label[for="${node.id}"]`)?.textContent : null) ?? node.closest("label")?.textContent ?? node.textContent;
    const name = (labelled ?? "").replace(/\s+/g, " ").trim();
    expect(name, `${node.tagName.toLowerCase()} has no accessible name`).not.toBe("");
    return name.replace(/(Accepting…|Sending…|Opening checkout…)$/, "").trim();
  });
}

afterEach(cleanup);

describe("invite: keyboard order", () => {
  it("signed in: terms are text, then Accept, then Decline", () => {
    const { container } = render(<AcceptView view={findMockAccept("signed-in")!} actions={sampleAcceptActions} />);
    expect(tabOrder(container)).toEqual(["Accept invite", "Decline invite"]);
  });

  it("signed out: one way forward, the emailed-link button, and no Accept to reach", () => {
    const { container } = render(<AcceptView view={findMockAccept("signed-out")!} actions={sampleAcceptActions} />);
    expect(tabOrder(container)).toEqual(["Email me a sign-in link"]);
  });

  it("sign-in link sent: the focus moves to the heading and the only stop is Send it again", async () => {
    const { container } = render(<AcceptView view={findMockAccept("signed-out")!} actions={sampleAcceptActions} />);
    fireEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Check your email"));
    expect(tabOrder(container)).toEqual(["Send it again"]);
  });

  it("wrong account: Switch account only", () => {
    const { container } = render(<AcceptView view={findMockAccept("wrong-account")!} actions={sampleAcceptActions} />);
    expect(tabOrder(container)).toEqual(["Switch account"]);
  });

  it("asking for a name and 18+: those fields come before Accept, in reading order", async () => {
    const { container } = render(<AcceptView view={findMockAccept("needs-profile")!} actions={sampleNeedsProfileActions} />);
    fireEvent.click(screen.getByRole("button", { name: /^Accept invite/ }));
    await screen.findByLabelText("Your name");
    expect(tabOrder(container)).toEqual(["Your name", "I'm 18 or older.", "Accept invite", "Decline invite"]);
  });

  it("decline confirmation: focus lands on its heading, then Decline, then Cancel; Cancel hands focus back", async () => {
    const { container } = render(<AcceptView view={findMockAccept("signed-in")!} actions={sampleAcceptActions} />);
    fireEvent.click(screen.getByRole("button", { name: "Decline invite" }));
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Decline this invite?"));
    expect(tabOrder(container)).toEqual(["Accept invite", "Decline invite", "Cancel"]);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Decline invite"));
  });

  it("closed and load-failed: nothing to tab to except Try again", () => {
    expect(tabOrder(render(<AcceptView view={findMockAccept("closed")!} actions={sampleAcceptActions} />).container)).toEqual([]);
    cleanup();
    expect(tabOrder(render(<AcceptView view={findMockAccept("load-failed")!} actions={sampleAcceptActions} />).container)).toEqual(["Try again"]);
  });
});

describe("pricing and checkout: keyboard order", () => {
  it("pilot (purchases closed): nothing to buy, so the only stop is the way back", () => {
    const { container } = render(<PricingView view={findMockPricing("pilot")!} />);
    expect(tabOrder(container)).toEqual(["Back to home"]);
  });

  it("checkout open: the two passes as one radio group, then the refund terms, then Continue; neither is selected", () => {
    const { container } = render(<PricingView view={findMockPricing("ready")!} />);
    const order = tabOrder(container);
    expect(order).toEqual(["Campaign Pass", "Founding Annual Pass", "See refund terms.", "Continue to checkout"]);
    expect(screen.getByRole("group", { name: "Pass" })).toBeTruthy();
    expect((screen.getAllByRole("radio") as HTMLInputElement[]).every((radio) => !radio.checked)).toBe(true);
  });

  it("checkout with a pass already owned: no purchase control is reachable", () => {
    const { container } = render(<PricingView view={findMockPricing("owned")!} />);
    expect(tabOrder(container)).toEqual(["Go to your offers"]);
  });
});
