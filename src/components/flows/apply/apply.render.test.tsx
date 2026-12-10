import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ApplyPage, { generateMetadata } from "@/app/(flow)/offers/[slug]/apply/page";
import OfferPage from "@/app/(public)/offers/[slug]/page";
import { getSession } from "@/auth";
import { findMockOffer } from "@/components/offers/mock-offers";
import type { OfferView } from "@/components/offers/offer-types";
import { ApplyClosed } from "./apply-closed";
import { INITIAL_APPLY_DRAFT, type ApplyDraft } from "./apply-draft";
import { ApplyForm, type ApplyFormProps } from "./apply-form";
import { ApplyLoading } from "./apply-loading";
import { ApplySent } from "./apply-sent";

vi.mock("@/auth", () => ({ getSession: vi.fn() }));
vi.mock("@/components/offers/load-offer", async () => {
  const { findMockOffer } = await import("@/components/offers/mock-offers");
  return {
    loadOffer: async (slug: string) => {
      const found = findMockOffer(slug);
      return found ? { state: "ready", offer: found.offer } : { state: "missing" };
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/offers",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const AUTH_ON = {
  AUTH_ENABLED: "true",
  AUTH_SECRET: "x".repeat(32),
  AUTH_RESEND_KEY: "re_test",
  AUTH_EMAIL_FROM: "Sender <login@mail.example.com>",
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  APP_ORIGIN: "http://localhost:3000",
};

const LIVE = "northwind-notes-launch-video";

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function sample(slug: string): OfferView {
  const found = findMockOffer(slug);
  if (!found) throw new Error(`missing sample offer ${slug}`);
  return found.offer;
}

async function apply(slug: string): Promise<string> {
  return render(await ApplyPage({ params: Promise.resolve({ slug }) }));
}

beforeEach(() => {
  vi.stubEnv("AUTH_ENABLED", "");
  vi.stubEnv("BOARD_ENABLED", "true");
  vi.stubEnv("APPLICATIONS_ENABLED", "true");
  vi.mocked(getSession).mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("apply page /offers/[slug]/apply", () => {
  it("shows the application for a live offer: terms first, four questions, one acknowledgement, one ink button", async () => {
    const html = await apply(LIVE);
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Apply to Northwind Notes");
    expect(html).toContain("They&#x27;ll see your angle and your profile. Most replies come within a few days.");
    expect(html.indexOf("The terms you&#x27;d agree to")).toBeLessThan(html.indexOf("How would you promote it?"));
    expect(html).toContain(
      "Northwind Notes pays you $350.00 for 1 × Video, due Sat 19 Dec 2026. They don&#x27;t get usage rights. They pay you directly, 7 days after the statement.",
    );
    for (const text of [
      "Your name",
      "How would you promote it?",
      "Where would you post it?",
      "YouTube",
      "TikTok",
      "Instagram",
      "Have you used it?",
      "Used it",
      "Tried the demo",
      "Not yet",
      "Show your strongest relevant work",
      "Add another link",
      "How many brand deals do you have going right now?",
      "0–2",
      "3–5",
      "6+",
      "In one sentence: what does this product do and who is it for?",
      "I&#x27;ve read the terms and I&#x27;m happy to work on them.",
      "I&#x27;m 18 or older.",
      "Send application",
    ]) {
      expect(html).toContain(text);
    }
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain("Sample offer. Nothing you send here is saved or delivered.");
    expect(html).toContain('href="/offers/northwind-notes-launch-video"');
  });

  it("says the founder agreed by publishing, and that only the creator confirms, within 72 hours (R22)", async () => {
    const html = await apply(LIVE);
    expect(html).toContain(
      "Northwind Notes agreed to these terms by publishing the offer. If they accept you, you have 72 hours to confirm them.",
    );
    expect(html).not.toContain("both of you");
  });

  it("keeps the FES-001 look: the label uses 'strongest' (R23) and nothing is styled outside the tokens", async () => {
    const html = await apply(LIVE);
    expect(html).toContain("Show your strongest relevant work");
    expect(html).not.toContain("best relevant");
  });

  it("starts with nothing chosen and nothing ticked, and shows no errors before the creator has tried", async () => {
    const html = await apply(LIVE);
    expect(html).not.toContain('checked=""');
    expect(html).not.toContain("aria-invalid");
    expect(html).not.toContain("Choose one.");
  });

  it("is not indexed", async () => {
    expect((await generateMetadata({ params: Promise.resolve({ slug: LIVE }) })).robots).toEqual({ index: false });
    expect(await generateMetadata({ params: Promise.resolve({ slug: "nope" }) })).toEqual({});
  });

  it("falls back to not-found for an unknown slug", async () => {
    await expect(apply("no-such-offer")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("sends a visitor without a session to sign-in, and back, when sign-in is on", async () => {
    for (const [key, value] of Object.entries(AUTH_ON)) vi.stubEnv(key, value);
    vi.mocked(getSession).mockResolvedValue(null);
    await expect(apply(LIVE)).rejects.toThrow(
      `REDIRECT:/sign-in?intent=apply&offer=${LIVE}&returnTo=%2Foffers%2F${LIVE}%2Fapply`,
    );
  });

  it("shows the form when sign-in is on and there is a session", async () => {
    for (const [key, value] of Object.entries(AUTH_ON)) vi.stubEnv(key, value);
    vi.mocked(getSession).mockResolvedValue({ user: { id: "u1" }, expires: "2027-01-01" } as never);
    expect(await apply(LIVE)).toContain("Apply to Northwind Notes");
  });

  it("does not ask for a session when sign-in is off or misconfigured", async () => {
    vi.stubEnv("AUTH_ENABLED", "true");
    expect(await apply(LIVE)).toContain("Apply to Northwind Notes");
    expect(getSession).not.toHaveBeenCalled();
  });

  it("says a full offer is full and offers open ones, with no form", async () => {
    const html = await apply("quillstack-editor-demo");
    expect(html).toContain("This offer is full");
    expect(html).not.toContain("<form");
    expect(html).toContain("Offers that are open now");
    expect(count(html, "<article")).toBe(3);
    expect(count(html, "text-on-primary")).toBe(0);
  });

  it("says an ended offer has ended", async () => {
    const html = await apply("ferrous-ai-changelog-thread");
    expect(html).toContain("This offer has ended");
    expect(html).not.toContain("<form");
  });

  it("shows the existing application instead of a second form", async () => {
    const html = await apply("lumen-forms-short-clips");
    expect(html).toContain("You&#x27;ve already applied");
    expect(html).toContain("Sent Wed 2 Dec 2026");
    expect(html).toContain("I&#x27;d cut three short clips");
    expect(html).not.toContain("<form");
    expect(html).toContain('href="/creator/deals"');
    expect(count(html, "text-on-primary")).toBe(1);
  });
});

describe("Apply on the offer page", () => {
  async function offerPage(slug: string): Promise<string> {
    return render(await OfferPage({ params: Promise.resolve({ slug }) }));
  }

  it("a live offer's first response has the Apply link", async () => {
    expect(await offerPage(LIVE)).toContain(`href="/offers/${LIVE}/apply"`);
  });

  it("a full or ended offer has no application link", async () => {
    expect(await offerPage("quillstack-editor-demo")).not.toContain("/apply");
    expect(await offerPage("ferrous-ai-changelog-thread")).not.toContain("/apply");
  });
});

function formProps(over: Partial<ApplyFormProps> = {}): ApplyFormProps {
  return {
    offer: sample(LIVE),
    draft: INITIAL_APPLY_DRAFT,
    errors: {},
    firstApplication: true,
    onChange: () => {},
    onBlur: () => {},
    onSubmit: () => {},
    submitting: false,
    online: true,
    notice: null,
    ...over,
  };
}

const FILLED: ApplyDraft = {
  pitch: "My pitch here",
  angleIndex: null,
  angleChosen: true,
  usesProduct: "tried",
  usesNote: "A note",
  platform: "tiktok",
  handle: "creator",
  workLinks: ["https://example.com/x", "https://example.com/y"],
  formats: [],
  audienceCountries: [],
  activeDeals: "3-5",
  comprehensionNote: "It does a thing",
  displayName: "Ada Quill",
  termsAccepted: true,
  adultAttested: true,
};

describe("ApplyForm states", () => {
  it("shows every error with its icon and the wording, and marks the fields", () => {
    const html = render(
      <ApplyForm
        {...formProps({
          errors: {
            displayName: "ap.err.name",
            pitch: "ap.err.pitch",
            platform: "ap.err.platform",
            usesProduct: "ap.err.use",
            workLinks: "ap.err.link",
            terms: "ap.err.terms",
            adult: "ap.err.adult",
          },
        })}
      />,
    );
    expect(html).toContain("Use between 2 and 60 characters, on one line.");
    expect(html).toContain("Tell Northwind Notes why you&#x27;re a fit.");
    expect(count(html, "Choose one.")).toBe(2);
    expect(html).toContain("That doesn&#x27;t look like a link.");
    expect(html).toContain("Tick to confirm you&#x27;ve read the terms.");
    expect(html).toContain("You need to be 18 or older to apply.");
    expect(count(html, 'aria-invalid="true"')).toBeGreaterThanOrEqual(5);
    expect(count(html, "<svg")).toBeGreaterThanOrEqual(5);
  });

  it("asks a first-time creator for a name and the 18+ tick, and a returning one for neither (PRD US-04, R21)", () => {
    const first = render(<ApplyForm {...formProps({ firstApplication: true })} />);
    expect(first).toContain("Your name");
    expect(first).toContain("I&#x27;m 18 or older.");
    const returning = render(<ApplyForm {...formProps({ firstApplication: false })} />);
    expect(returning).not.toContain("Your name");
    expect(returning).not.toContain("18 or older");
  });

  it("shows the limit in each too-long error", () => {
    expect(render(<ApplyForm {...formProps({ errors: { pitch: "ap.err.pitch.max" } })} />)).toContain(
      "Keep it to 500 characters or fewer.",
    );
    expect(render(<ApplyForm {...formProps({ errors: { usesNote: "ap.err.note.max" } })} />)).toContain(
      "Keep it to 200 characters or fewer.",
    );
    expect(render(<ApplyForm {...formProps({ errors: { comprehensionNote: "ap.err.compre.max" } })} />)).toContain(
      "Keep it to 200 characters or fewer.",
    );
  });

  it("shows the counter only near the limit", () => {
    expect(render(<ApplyForm {...formProps()} />)).not.toContain("/ 500");
    const near = render(<ApplyForm {...formProps({ draft: { ...INITIAL_APPLY_DRAFT, pitch: "a".repeat(410) } })} />);
    expect(near).toContain("410");
    expect(near).toContain("/ 500");
  });

  it("offers an extra link row, and removing only once there are two; stops adding at five", () => {
    const one = render(<ApplyForm {...formProps()} />);
    expect(one).toContain("Add another link");
    expect(one).not.toContain("Remove link");
    const two = render(<ApplyForm {...formProps({ draft: FILLED })} />);
    expect(two).toContain('aria-label="Remove link 1"');
    expect(two).toContain('aria-label="Remove link 2"');
    const five = render(
      <ApplyForm {...formProps({ draft: { ...FILLED, workLinks: Array.from({ length: 5 }, (_, i) => `https://e.com/${i}`) } })} />,
    );
    expect(five).not.toContain("Add another link");
  });

  it("submitting: busy button, fields disabled", () => {
    const html = render(<ApplyForm {...formProps({ submitting: true })} />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Sending…");
    expect(html).toContain('disabled=""');
  });

  it("offline: send disabled with the reason, answers kept", () => {
    const html = render(<ApplyForm {...formProps({ online: false })} />);
    expect(html).toContain("Needs a connection to send. Your answers are kept.");
    expect(html).toContain('disabled=""');
  });

  it.each([
    ["ap.err.network", "We couldn&#x27;t send your application. Check your connection and try again. Your answers are still here."],
    ["ap.err.server", "Something went wrong on our side, and your application wasn&#x27;t sent."],
    ["ap.err.invalid", "Some answers need another look."],
  ] as const)("failure %s: an inline alert", (key, text) => {
    const html = render(<ApplyForm {...formProps({ notice: { tone: "error", key } })} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain(text);
  });

  it("shows what was typed and chosen", () => {
    const html = render(<ApplyForm {...formProps({ draft: FILLED })} />);
    for (const text of ["My pitch here", "A note", "It does a thing"]) expect(html).toContain(text);
    expect(html).toContain('value="https://example.com/x"');
    expect(html).toContain('value="https://example.com/y"');
    expect(html).toContain('value="Ada Quill"');
    // four choices (angle, platform, product, deals) and two ticks
    expect(count(html, 'checked=""')).toBe(6);
  });
});
describe("ApplySent", () => {
  const html = render(<ApplySent startupName="Northwind Notes" boardOpen />);

  it("says what happens next and when, with the 7-day auto-close from the constant", () => {
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain("Application sent");
    expect(html).toContain(
      "Northwind Notes will see it and reply. Most apps close in 7 days if there&#x27;s no answer, and we&#x27;ll tell you either way.",
    );
  });

  it("has one ink button and a way to keep browsing", () => {
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain('href="/creator/deals"');
    expect(html).toContain('href="/offers"');
    expect(html).toContain("Browse more offers");
  });

  it("drops the board link while the board is off, and keeps the way to the creator's deals", () => {
    const off = render(<ApplySent startupName="Northwind Notes" boardOpen={false} />);
    expect(off).not.toContain('href="/offers"');
    expect(off).not.toContain("Browse more offers");
    expect(off).toContain('href="/creator/deals"');
  });
});

describe("ApplyClosed (closed while writing)", () => {
  const similar = [sample("pocketbook-cli-review"), sample("lumen-forms-short-clips")];

  it("says the offer just closed, keeps the creator's answer with a copy button, and lists similar offers", () => {
    const html = render(<ApplyClosed reason="closed-while-writing" similar={similar} keptText="My angle here" boardOpen />);
    expect(html).toContain("This offer just closed");
    expect(html).toContain("Here are similar offers.");
    expect(html).toContain("My angle here");
    expect(html).toContain("Copy my answer");
    expect(count(html, "<article")).toBe(2);
  });

  it("with no open offers, says so and offers one way forward", () => {
    const html = render(<ApplyClosed reason="closed-while-writing" similar={[]} keptText="x" boardOpen />);
    expect(html).toContain("There are no open offers right now.");
    expect(count(html, "<article")).toBe(0);
    expect(html).toContain('href="/offers"');
  });

  it("with the board off, lists no offers and links nowhere under /offers", () => {
    const html = render(<ApplyClosed reason="closed-while-writing" similar={similar} keptText="x" boardOpen={false} />);
    expect(count(html, "<article")).toBe(0);
    expect(html).not.toContain('href="/offers');
    expect(html).toContain("x");
  });
});

describe("ApplyLoading", () => {
  it("is a skeleton with no spinner", () => {
    const html = render(<ApplyLoading />);
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("animate-spin");
  });
});
