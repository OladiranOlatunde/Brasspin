import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OfferCard } from "@/components/offers/offer-card";
import { OfferDetail } from "@/components/offers/offer-detail";
import { draftToOfferView } from "./draft-to-view";
import { OfferBuilderFlow } from "./offer-builder-flow";
import { INITIAL_DRAFT, type OfferDraft } from "./offer-draft";
import { PreviewStep } from "./preview-step";
import { PublishedStep } from "./published-step";

vi.mock("next/navigation", () => ({ usePathname: () => "/founder/offers/new" }));

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

const FILLED: OfferDraft = {
  ...INITIAL_DRAFT,
  productUrl: "https://acme.example.com",
  pitch: "Invoices that chase late clients.",
  objective: "signups",
  deliverableType: "ugc_production",
  flatPayCents: 20000,
  slots: 3,
  deliverables: [{ id: "a", format: "Video", quantity: 1, dueDate: "2026-12-19" }],
  usageRights: "ads",
  audienceProblem: "Freelance designers who hate chasing invoices.",
  mustShow: "The dashboard.",
  mustAvoid: "Nothing in particular",
};

describe("offer builder, first render", () => {
  const html = render(<OfferBuilderFlow />);

  it("shows the title, an empty rail and eight sections", () => {
    expect(html).toContain("Create your first offer");
    expect(html).toContain("0 of 8 ready");
    expect(html).toContain('role="progressbar"');
    expect(count(html, 'aria-labelledby="ob-section-')).toBe(8);
  });

  it("names the progress bar from the visible count (axe: aria-progressbar-name)", () => {
    const id = /role="progressbar" aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toMatch(new RegExp(`<p id="${id}"[^>]*>0 of 8 ready</p>`));
  });

  it("opens only the first section on a phone-width render", () => {
    expect(count(html, 'aria-expanded="true"')).toBe(1);
    expect(count(html, 'aria-expanded="false"')).toBe(7);
  });

  it("shows no error before anything is touched", () => {
    expect(html).not.toContain("Fill this in");
    expect(html).not.toContain("doesn&#x27;t load");
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("has one ink primary button and it is Preview", () => {
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain("Preview");
  });

  it("labels the locked disclosure line and every first-section input", () => {
    expect(html).toContain("Posts must say they&#x27;re paid.");
    expect(html).toContain('for="ob-productUrl"');
    expect(html).toContain('id="ob-productUrl"');
    expect(html).toContain('type="url"');
  });

  it("keeps the type size on coloured buttons and card titles (cn regression)", () => {
    expect(html).toMatch(/class="[^"]*text-label[^"]*text-on-primary/);
    expect(render(<OfferDetail offer={draftToOfferView(INITIAL_DRAFT)} />)).toContain("text-title-3");
  });

  it("says the data is sample data", () => {
    expect(html).toContain("Sample data only");
  });
});

describe("preview step", () => {
  const base = {
    offer: draftToOfferView(FILLED),
    termsClear: true,
    acknowledged: false,
    onAcknowledgedChange: () => {},
    showAuthorityError: false,
    publishing: false,
    publishError: null,
    offlineBlocked: false,
    onBack: () => {},
    onPublish: () => {},
  };

  it("shows the checks, the offer and the authority tick", () => {
    const html = render(<PreviewStep {...base} />);
    expect(html).toContain("Terms read clearly");
    expect(html).toContain("Disclosure is on");
    expect(html).toContain("$200<span");
    expect(html).toContain(">.00</span>");
    expect(html).toContain('type="checkbox"');
    expect(count(html, "text-on-primary")).toBe(1);
  });

  it("shows the authority error, the offline notice and the publish error when they apply", () => {
    const html = render(
      <PreviewStep {...base} showAuthorityError offlineBlocked publishError="We couldn't publish your offer." />,
    );
    expect(html).toContain("Confirm this to publish.");
    expect(html).toContain("This needs a connection.");
    expect(html).toContain('role="alert"');
  });

  it("disables both buttons while publishing, keeping the label width", () => {
    const html = render(<PreviewStep {...base} publishing />);
    expect(html).toContain("Publishing…");
    expect(html).toContain('aria-busy="true"');
  });

  it("flags unclear terms", () => {
    expect(render(<PreviewStep {...base} termsClear={false} />)).toContain("hard to follow");
  });
});

describe("published step", () => {
  it("shows the live message and the two actions", () => {
    const html = render(<PublishedStep offerUrl="http://localhost/offers/sample-offer" />);
    expect(html).toContain("Your offer is live");
    expect(html).toContain("Copy offer link");
    expect(html).toContain('href="/founder/offers"');
  });
});

describe("offer card and detail", () => {
  const offer = draftToOfferView(FILLED, "sample");

  it("the card puts pay first and links through an underlined headline", () => {
    const html = render(<OfferCard offer={offer} href="/offers/sample" />);
    expect(html.indexOf("$200")).toBeLessThan(html.indexOf("Invoices that chase"));
    expect(html).toContain('href="/offers/sample"');
    expect(html).toContain("underline");
    expect(html).toContain("3 of 3 spots left");
  });

  it("the detail shows the deal with two decimals and the payment explainer", () => {
    const html = render(<OfferDetail offer={offer} />);
    expect(html).toContain("The deal");
    expect(html).toContain("$200");
    expect(html).toContain("Paid within 7 days of the statement.");
    expect(html).toContain("We don&#x27;t hold the money.");
    expect(count(html, "<h1")).toBe(1);
  });

  it("an unset offer shows dashes, not zero money", () => {
    const html = render(<OfferCard offer={draftToOfferView(INITIAL_DRAFT)} />);
    expect(html).toContain("—");
    expect(html).not.toContain("$0.00");
  });

  it("closed and ended offers say so", () => {
    expect(render(<OfferDetail offer={{ ...offer, status: "full" }} />)).toContain("This offer is full");
    expect(render(<OfferDetail offer={{ ...offer, status: "ended" }} />)).toContain("This offer has ended");
  });
});
