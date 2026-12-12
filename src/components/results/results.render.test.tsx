import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import ResultsPreviewPage from "@/app/preview/results/[state]/page";
import FounderResultsPage from "@/app/(app)/founder/results/page";
import { findMockResults, MOCK_RESULTS_STATES, SAMPLE_RESULTS, sampleResultsActions } from "./mock-results";
import { ResultsLive } from "./results-live";
import type { ResultsClient } from "./results-api";
import { ResultsView, type ResultsActions, type ResultsViewState } from "./results-view";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const view = (state: string): ResultsViewState => findMockResults(state)!;
const actions = (over: Partial<ResultsActions> = {}): ResultsActions => ({ ...sampleResultsActions, retry: vi.fn(), ...over });
const html = (state: string) => renderToStaticMarkup(<ResultsView view={view(state)} actions={actions()} startupName="Northwind Notes" />);

const plain = (markup: string) => new DOMParser().parseFromString(markup, "text/html").body.textContent ?? "";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ready: one answer first, then the evidence", () => {
  const out = html("ready");

  it("opens with the cost per signup in money, with its basis and the provisional note", () => {
    expect(out).toContain("Cost per signup");
    expect(plain(out)).toContain("$4.68");
    expect(out).toContain("From 64 signups.");
    expect(out).toContain("Provisional until the window closes.");
    expect(out.indexOf("Cost per signup")).toBeLessThan(out.indexOf("Six levels of measurement"));
  });

  it("labels every level with its source, and says the link page is a lower bound", () => {
    expect(out).toContain("30,000 views");
    expect(out).toContain("YouTube API, verified");
    expect(out).toContain("Link page (a lower bound)");
    expect(out).toContain("Pixel, verified");
    expect(out).toContain("Stripe, verified");
    expect(plain(out)).toContain("$420.00");
    expect(out).toContain("Counted from the link page and verified sources.");
  });

  it("names the leak in a sentence that does not overreach", () => {
    expect(out).toContain("Most people stopped between the click and the sign-up.");
    expect(out).toContain("This is a pattern, not a diagnosis.");
  });

  it("claims view counts as YouTube numbers only where the contract says verified; everything else is the creator's word", () => {
    expect(out).toContain("30,000, YouTube API");
    expect(out).toContain("18,000, reported by creator");
    const doc = new DOMParser().parseFromString(out, "text/html");
    const rows = [...doc.querySelectorAll("tbody tr")];
    expect(rows[1]!.textContent).not.toContain("YouTube API");
  });

  it("shows a dash for a cost per customer the server did not state", () => {
    const doc = new DOMParser().parseFromString(out, "text/html");
    expect(doc.querySelectorAll("tbody tr")[1]!.textContent).toContain("—");
    expect(plain(out)).toContain("$99.84");
  });

  it("links to measurement setup and has one h1", () => {
    expect(out).toContain('href="/founder/measurement"');
    expect(out.split("<h1").length - 1).toBe(1);
  });
});

describe("no signups yet", () => {
  it("says so instead of showing a cost, and leaves the leak finder honest", () => {
    const out = html("no-signups");
    expect(out).toContain("No signups yet, so there is no cost per signup.");
    expect(out).toContain("There isn&#x27;t enough data yet to say where people stopped.");
    expect(out).toContain("No data yet");
  });
});

describe("empty: measuring", () => {
  it("says results appear after the first views, and the day the first email arrives", () => {
    const out = html("measuring");
    expect(out).toContain("Results appear after the first views.");
    expect(out).toContain("The first results email arrives on Thu 10 Dec 2026.");
    expect(out).not.toContain("Cost per signup");
  });
});

describe("loading, error, permission, expired", () => {
  it("loading is busy and shows no amounts", () => {
    const out = html("loading");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading your results…");
    expect(out).not.toContain("$");
  });

  it("error offers Try again, which calls retry", () => {
    const a = actions();
    render(<ResultsView view={view("error")} actions={a} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(a.retry).toHaveBeenCalledTimes(1);
  });

  it("permission: private to the founder, with a sign-in link", () => {
    const out = html("denied");
    expect(out).toContain("private to the founder");
    expect(out).toContain('href="/sign-in"');
    expect(out).not.toContain("Cost per signup");
  });

  it("expired: says the link expired and shows no figures", () => {
    const out = html("expired");
    expect(out).toContain("This results link has expired.");
    expect(out).not.toContain("Cost per signup");
  });
});

describe("offline", () => {
  it("says the figures may be stale and blocks marking a winner", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const markWinner = vi.fn();
    render(<ResultsView view={view("ready")} actions={actions({ markWinner })} />);
    expect(screen.getByText(/You're offline\./)).toBeTruthy();
    const buttons = screen.getAllByRole("button", { name: /Mark winner/ }) as HTMLButtonElement[];
    expect(buttons.every((button) => button.disabled)).toBe(true);
    fireEvent.click(buttons[0]!);
    expect(markWinner).not.toHaveBeenCalled();
  });
});

describe("marking a winner", () => {
  it("saves with the notes, then shows the winner and a rebook link to that creator's deal", async () => {
    const markWinner = vi.fn(async (creatorId: string, notes: string | null) => ({ ok: true as const, results: { ...SAMPLE_RESULTS, winner_creator_id: creatorId, winner_notes: notes } }));
    render(<ResultsView view={view("ready")} actions={actions({ markWinner })} />);
    fireEvent.change(screen.getByLabelText(/Founder notes/), { target: { value: " Rebook in spring " } });
    const row = screen.getByRole("row", { name: /Mei Tanaka/ });
    fireEvent.click(within(row).getByRole("button", { name: /Mark winner/ }));
    await waitFor(() => expect(within(screen.getByRole("row", { name: /Mei Tanaka/ })).getByRole("button", { name: /Winner marked/ })).toBeTruthy());
    expect(markWinner).toHaveBeenCalledWith("c1", "Rebook in spring");
    expect(screen.getByRole("link", { name: "Rebook Mei Tanaka" }).getAttribute("href")).toBe("/founder/deals/d1/rebook");
  });

  it("the marked button stays enabled (so focus is kept) and pressing it again saves nothing", async () => {
    const markWinner = vi.fn(async (creatorId: string) => ({ ok: true as const, results: { ...SAMPLE_RESULTS, winner_creator_id: creatorId } }));
    render(<ResultsView view={view("winner")} actions={actions({ markWinner })} />);
    const marked = screen.getAllByRole("button", { name: /Winner marked/ })[0] as HTMLButtonElement;
    expect(marked.disabled).toBe(false);
    expect(marked.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(marked);
    expect(markWinner).not.toHaveBeenCalled();
  });

  it("a failed save says so and marks nothing", async () => {
    render(<ResultsView view={view("ready")} actions={actions({ markWinner: async () => ({ ok: false, reason: "error" }) })} />);
    fireEvent.click(within(screen.getByRole("row", { name: /Mei Tanaka/ })).getByRole("button", { name: /Mark winner/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("We couldn't save the winner.");
    expect(screen.queryByRole("link", { name: /^Rebook/ })).toBeNull();
  });

  it("ignores a second press while the first is saving", async () => {
    let finish: (value: { ok: true; results: typeof SAMPLE_RESULTS }) => void = () => undefined;
    const markWinner = vi.fn(() => new Promise<{ ok: true; results: typeof SAMPLE_RESULTS }>((resolve) => (finish = resolve)));
    render(<ResultsView view={view("ready")} actions={actions({ markWinner })} />);
    const button = within(screen.getByRole("row", { name: /Mei Tanaka/ })).getByRole("button", { name: /Mark winner/ });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(markWinner).toHaveBeenCalledTimes(1);
    finish({ ok: true, results: SAMPLE_RESULTS });
    await waitFor(() => expect(markWinner).toHaveBeenCalledTimes(1));
  });
});

describe("ResultsLive reads through the client", () => {
  const client = (load: ResultsClient["load"]): ResultsClient => ({ load, markWinner: sampleResultsActions.markWinner });

  it("loading, then the figures", async () => {
    render(<ResultsLive offerId="o1" client={client(async () => ({ ok: true, value: SAMPLE_RESULTS }))} />);
    expect(screen.getByText("Loading your results…")).toBeTruthy();
    expect(await screen.findByText("Cost per signup")).toBeTruthy();
  });

  it("a failed read shows the error state and Try again reads again", async () => {
    const load = vi.fn<ResultsClient["load"]>().mockResolvedValueOnce({ ok: false, reason: "error" }).mockResolvedValueOnce({ ok: true, value: SAMPLE_RESULTS });
    render(<ResultsLive offerId="o1" client={client(load)} />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Cost per signup")).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("a read that is refused shows the permission state", async () => {
    render(<ResultsLive offerId="o1" client={client(async () => ({ ok: false, reason: "denied" }))} />);
    expect(await screen.findByText(/private to the founder/)).toBeTruthy();
  });
});

describe("copy and structure, in every state", () => {
  for (const state of MOCK_RESULTS_STATES) {
    it(`${state}: no banned wording, no inline style, one h1, valid structure`, () => {
      const out = html(state);
      expect(out).not.toMatch(/guarantee|unlimited|leaderboard|forever/i);
      expect(new DOMParser().parseFromString(out, "text/html").querySelector("[style]")).toBeNull();
      expect(out.split("<h1").length - 1).toBe(1);
      const doc = new DOMParser().parseFromString(`<!doctype html><html lang="en"><head><title>Results</title></head><body><main id="main">${out}</main></body></html>`, "text/html");
      expect(auditDocument(doc, { requireLang: true, requireTitle: true, requireMain: true })).toEqual([]);
    });
  }

  it("the index page points to an offer's results and has one h1", () => {
    const out = renderToStaticMarkup(<FounderResultsPage />);
    expect(out).toContain("Results live with each offer.");
    expect(out).toContain('href="/founder/offers"');
    expect(out.split("<h1").length - 1).toBe(1);
  });

  it("the preview route 404s for an unknown state", async () => {
    await expect(ResultsPreviewPage({ params: Promise.resolve({ state: "nope" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
