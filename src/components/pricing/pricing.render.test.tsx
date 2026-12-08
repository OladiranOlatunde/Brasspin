import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import PricingPage from "@/app/(marketing)/pricing/page";
import { loadActivePass, loadSeats } from "./load-pricing";
import PricingPreviewPage from "@/app/preview/pricing/[state]/page";
import { CAMPAIGN_PASS_MAX_DEALS, FOUNDING_ANNUAL_MONTHS, FOUNDING_ANNUAL_SEATS, MAX_SLOTS_PER_OFFER } from "@/config/constants";
import { findMockPricing, MOCK_PRICING_STATES } from "./mock-pricing";
import { PricingView } from "./pricing-view";
import type { PricingView as View, StartCheckout } from "./pricing-types";

vi.mock("./load-pricing", () => ({ loadSeats: vi.fn(), loadActivePass: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const view = (state: string): View => findMockPricing(state)!;
const html = (state: string) => renderToStaticMarkup(<PricingView view={view(state)} />);
const describedBy = (el: HTMLElement) =>
  (el.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const radios = () => screen.queryAllByRole("radio") as HTMLInputElement[];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("/pricing while purchases are closed (the live page)", () => {
  const live = async () => {
    vi.mocked(loadSeats).mockResolvedValue({ total: FOUNDING_ANNUAL_SEATS, left: 17 });
    vi.mocked(loadActivePass).mockResolvedValue(null);
    return renderToStaticMarkup(await PricingPage());
  };

  it("shows both passes with prices and limits from configuration, and the pilot notice", async () => {
    const out = await live();
    expect(out).toContain("Choose a pass for your creator campaign");
    expect(out).toContain("We&#x27;re preparing a small pilot. Pass purchases are not open yet.");
    expect(out).toContain("Campaign Pass");
    expect(out).toContain("Founding Annual Pass");
    expect(out).toContain("$49");
    expect(out).toContain("$199");
    expect(out).toContain(`Up to ${CAMPAIGN_PASS_MAX_DEALS} deals.`);
    expect(out).toContain(`Up to ${MAX_SLOTS_PER_OFFER} active deals per offer for ${FOUNDING_ANNUAL_MONTHS} months.`);
    expect(out).toContain(`Available to the first ${FOUNDING_ANNUAL_SEATS} founders.`);
  });

  it("shows the real seat count the server gave, and no count when the server could not be asked", async () => {
    expect(await live()).toContain(`17 of ${FOUNDING_ANNUAL_SEATS} left.`);
    vi.mocked(loadSeats).mockResolvedValue(null);
    expect(renderToStaticMarkup(await PricingPage())).not.toContain(" left.");
  });

  it("has no buy button, no radio and no form while the gate is closed", async () => {
    const out = await live();
    expect(out).not.toContain("<form");
    expect(out).not.toContain('type="radio"');
    expect(out).not.toContain("Continue to checkout");
  });

  it("has exactly one h1 and the pass names as h2", async () => {
    const out = await live();
    expect(out.split("<h1").length - 1).toBe(1);
    expect(out.split("<h2").length - 1).toBe(2);
  });

  it("opens the buy button only when the founder opens the gate, with the seller and refund terms", async () => {
    vi.stubEnv("PASS_CHECKOUT_ENABLED", "true");
    vi.stubEnv("PASS_SELLER_NAME", "Sample seller");
    vi.stubEnv("PASS_REFUND_URL", "/refunds");
    vi.mocked(loadSeats).mockResolvedValue({ total: FOUNDING_ANNUAL_SEATS, left: 17 });
    vi.mocked(loadActivePass).mockResolvedValue(null);
    const out = renderToStaticMarkup(await PricingPage());
    expect(out).toContain("Continue to checkout");
    expect(out).toContain("Sold by Sample seller.");
    expect(out.split('type="radio"').length - 1).toBe(2);
    expect(out).not.toContain('checked=""');
    vi.stubEnv("PASS_REFUND_URL", "");
    expect(renderToStaticMarkup(await PricingPage())).not.toContain("Continue to checkout");
    vi.unstubAllEnvs();
  });

  it("a founder with an active pass is told so and is offered no second purchase", async () => {
    vi.mocked(loadSeats).mockResolvedValue({ total: FOUNDING_ANNUAL_SEATS, left: 17 });
    vi.mocked(loadActivePass).mockResolvedValue({ kind: "campaign", dealLimit: 5, endsOn: null });
    const out = renderToStaticMarkup(await PricingPage());
    expect(out).toContain("You have Campaign Pass. It covers up to 5 deals.");
    expect(out).not.toContain('type="radio"');
  });
});

describe("copy rules, in every state", () => {
  const BANNED = [/unlimited/i, /countdown|ends in|hurry|limited time|filling fast|only \d+ left/i, /best value|most popular|recommended|save \$/i, /refunded|guarantee/i];
  for (const state of MOCK_PRICING_STATES) {
    it(`${state}: no banned or pressure wording, no inline style`, () => {
      const out = html(state);
      for (const rule of BANNED) expect(out).not.toMatch(rule);
      expect(new DOMParser().parseFromString(out, "text/html").querySelector("[style]")).toBeNull();
    });
  }
});

describe("ready", () => {
  it("lists two equal passes and selects neither", () => {
    render(<PricingView view={view("ready")} />);
    expect(radios()).toHaveLength(2);
    expect(radios().every((radio) => !radio.checked)).toBe(true);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Campaign Pass", "Founding Annual Pass"]);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("names each radio by its pass and describes it by its detail", () => {
    render(<PricingView view={view("ready")} />);
    expect(describedBy(screen.getByRole("radio", { name: "Campaign Pass" }))).toContain(`One launch. Up to ${CAMPAIGN_PASS_MAX_DEALS} deals.`);
  });

  it("with nothing chosen, says so, links the message to the group, and moves focus to the first option", async () => {
    const start = vi.fn<StartCheckout>();
    render(<PricingView view={view("ready")} startCheckout={start} />);
    fireEvent.click(screen.getByRole("button", { name: /Continue to checkout/ }));
    expect(await screen.findByText("Select a pass to continue.")).toBeTruthy();
    expect(describedBy(screen.getByRole("group"))).toContain("Select a pass to continue.");
    expect(document.activeElement).toBe(radios()[0]);
    expect(start).not.toHaveBeenCalled();
  });

  it("sends only the chosen kind to checkout, and follows only an https address", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const start = vi.fn<StartCheckout>(async () => ({ ok: true, url: "https://checkout.example.com/s/1" }));
    render(<PricingView view={view("ready")} startCheckout={start} />);
    fireEvent.click(screen.getByRole("radio", { name: "Founding Annual Pass" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue to checkout/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.example.com/s/1"));
    expect(start).toHaveBeenCalledExactlyOnceWith("founding_annual");
    vi.unstubAllGlobals();
  });

  it("refuses an address that is not https and keeps the form", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    render(<PricingView view={view("ready")} startCheckout={async () => ({ ok: true, url: "javascript:alert(1)" })} />);
    fireEvent.click(screen.getByRole("radio", { name: "Campaign Pass" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue to checkout/ }));
    expect(await screen.findByText(/couldn.t open checkout/i)).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
    expect((screen.getByRole("radio", { name: "Campaign Pass" }) as HTMLInputElement).checked).toBe(true);
    vi.unstubAllGlobals();
  });

  it("shows each failure in words and never switches the pass for the founder", async () => {
    render(<PricingView view={view("ready")} startCheckout={async () => ({ ok: false, reason: "price_changed" })} />);
    fireEvent.click(screen.getByRole("radio", { name: "Campaign Pass" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue to checkout/ }));
    expect(await screen.findByText("The price changed. Review it, then continue.")).toBeTruthy();
    expect((screen.getByRole("radio", { name: "Campaign Pass" }) as HTMLInputElement).checked).toBe(true);
  });

  it("shows the seller and a refund link, and the tax line, before the button", () => {
    const out = html("ready");
    expect(out).toContain("Sold by Sample seller (not a real seller).");
    expect(out).toContain("See refund terms.");
    expect(out).toContain("Any applicable tax and the final total are shown before you pay.");
    expect(out.indexOf("Any applicable tax")).toBeLessThan(out.indexOf("Continue to checkout"));
  });

  it("is blocked while offline, with the reason shown and no queued charge", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<PricingView view={view("ready")} startCheckout={vi.fn()} />);
    expect(screen.getByText("You're offline. Connect to check prices and availability.")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Continue to checkout/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("annual sold out", () => {
  it("disables the annual pass with its reason, keeps Campaign selectable and never switches it for them", () => {
    render(<PricingView view={view("annual-sold-out")} />);
    const annual = screen.getByRole("radio", { name: "Founding Annual Pass" }) as HTMLInputElement;
    const campaign = screen.getByRole("radio", { name: "Campaign Pass" }) as HTMLInputElement;
    expect(annual.disabled).toBe(true);
    expect(describedBy(annual)).toContain("All founding annual passes have been claimed.");
    expect(campaign.disabled).toBe(false);
    expect(campaign.checked).toBe(false);
  });
});

describe("the other states", () => {
  it("loading: a busy region with a status and no price or button", () => {
    const out = html("loading");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading passes…");
    expect(out).not.toContain("$");
    expect(out).not.toContain("<button");
  });

  it("unknown availability: says so, offers Try again, shows no seat count", () => {
    render(<PricingView view={view("unknown")} />);
    expect(screen.getByText("We couldn't check availability.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.queryByText(/ left\./)).toBeNull();
  });

  it("error: an alert and Try again, no prices", () => {
    render(<PricingView view={view("error")} />);
    expect(screen.getByRole("alert").textContent).toContain("We couldn't load the passes. Try again.");
  });

  it("denied: asks for sign-in with one link to /sign-in", () => {
    render(<PricingView view={view("denied")} />);
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/sign-in");
  });

  it("owned: shows what they have and one way on, with no second purchase", () => {
    render(<PricingView view={view("owned")} />);
    expect(screen.getByRole("link", { name: "Go to your offers" }).getAttribute("href")).toBe("/founder/offers");
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });
});

describe("structure", () => {
  for (const state of MOCK_PRICING_STATES) {
    it(`${state}: one h1, labelled controls, valid references`, () => {
      const doc = new DOMParser().parseFromString(
        `<!doctype html><html lang="en"><head><title>Pricing</title></head><body><main id="main">${html(state)}</main></body></html>`,
        "text/html",
      );
      expect(auditDocument(doc, { requireLang: true, requireTitle: true, requireMain: true })).toEqual([]);
    });
  }

  it("the preview route 404s for an unknown state", async () => {
    await expect(PricingPreviewPage({ params: Promise.resolve({ state: "nope" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
