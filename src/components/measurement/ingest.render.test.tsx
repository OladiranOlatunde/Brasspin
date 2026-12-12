import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BRAND } from "@/config/brand";
import { auditDocument } from "../../../e2e/helpers/audit-document";
import IngestPreviewPage from "@/app/preview/measurement/[state]/page";
import type { IngestClient } from "@/components/results/results-api";
import { IngestLive } from "./ingest-live";
import { IngestView, type IngestActions } from "./ingest-view";
import { findMockIngest, MOCK_INGEST_STATES, sampleIngestActions } from "./mock-ingest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const actions = (over: Partial<IngestActions> = {}): IngestActions => ({ ...sampleIngestActions(), ...over });
const html = (state: string) => renderToStaticMarkup(<IngestView view={findMockIngest(state)!} actions={actions()} />);
const plain = (markup: string) => new DOMParser().parseFromString(markup, "text/html").body.textContent ?? "";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("states of the measurement card", () => {
  it("not installed: says Not connected, shows the snippet with the public key only, and offers the check", () => {
    const out = html("not-installed");
    expect(out).toContain("Not connected");
    expect(out).toContain(`Add the ${BRAND.name} pixel`);
    expect(out).toContain("data-site=&quot;pk_sample_0123abcd&quot;");
    expect(out).toContain("No domain registered yet.");
    expect(out).toContain("Check installation");
    expect(out).not.toMatch(/secret_|sk_/);
  });

  it("waiting: says Waiting for first event and gives no progress figure", () => {
    const out = html("waiting");
    expect(out).toContain("Waiting for first event");
    expect(out).toContain("Waiting for the first event. This can take a few minutes.");
    expect(out).toContain("northwind.example.com");
  });

  it("connected: says Verified with the first and last event times, hides the snippet and the check", () => {
    const out = html("connected");
    expect(out).toContain("Verified");
    expect(out).toContain("First event seen Mon 7 Dec 2026, 09:30 UTC.");
    expect(out).toContain("Last event Tue 8 Dec 2026, 14:05 UTC.");
    expect(out).not.toContain("Your snippet");
    expect(out).not.toContain("Check installation");
    expect(out).toContain("No events were turned away.");
  });

  it("connected with dropped events: shows the total, the window, and each reason with its count; leaves out zero rows", () => {
    const text = plain(html("connected-dropped"));
    expect(text).toContain("Events not counted7");
    expect(text).toContain("In the last 7 days.");
    expect(text).toContain("From a site that isn't on your domain list5");
    expect(text).toContain("Over the rate limit2");
    expect(text).not.toContain("Signature didn't match");
    expect(text).toContain("They are not in any statement.");
  });

  it("no snippet from the server: says it isn't ready and disables the check", () => {
    render(<IngestView view={findMockIngest("no-snippet")!} actions={actions()} />);
    expect(screen.getByText("Your snippet isn't ready yet. Try again in a moment.")).toBeTruthy();
    expect((screen.getByRole("button", { name: /^Check installation/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("loading: busy, no counts", () => {
    const out = html("loading");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading your measurement setup…");
    expect(out).not.toContain("Events counted");
  });

  it("error: Try again calls retry", () => {
    const retry = vi.fn();
    render(<IngestView view={{ state: "error" }} actions={actions({ retry })} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("denied: for founders, with a sign-in link", () => {
    const out = html("denied");
    expect(out).toContain("Measurement is for founders.");
    expect(out).toContain('href="/sign-in"');
  });

  it("expired: says the check timed out and offers Check again", () => {
    render(<IngestView view={{ state: "expired" }} actions={actions()} />);
    expect(screen.getByText(/That check timed out/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Check again/ })).toBeTruthy();
  });

  it("offline: says so and blocks the check", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const check = vi.fn();
    render(<IngestView view={findMockIngest("waiting")!} actions={actions({ check })} />);
    expect(screen.getByText(/You're offline\./)).toBeTruthy();
    const button = screen.getByRole("button", { name: /^Check installation/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(check).not.toHaveBeenCalled();
  });
});

describe("the check", () => {
  it("not seen first (says what to do and offers Check again), then seen (Pixel connected with the time)", async () => {
    render(<IngestView view={findMockIngest("waiting")!} actions={sampleIngestActions()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Check installation/ }));
    expect(await screen.findByText("We couldn't see an event yet. Check the setup and try again.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Check again/ }));
    expect(await screen.findByText("Pixel connected. First event seen Tue 8 Dec 2026, 14:05 UTC.")).toBeTruthy();
    expect(screen.getByText("Verified")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Check/ })).toBeNull();
  });

  it("a timed-out check says to start a new one", async () => {
    const check = async () => ({ ok: true as const, check: { seen: false, seen_at: null, expired: true } });
    render(<IngestView view={findMockIngest("waiting")!} actions={actions({ check })} />);
    fireEvent.click(screen.getByRole("button", { name: /^Check installation/ }));
    expect(await screen.findByText(/That check timed out/)).toBeTruthy();
  });

  it("a failed check says nothing was changed and can be repeated", async () => {
    const check = vi.fn(async () => ({ ok: false as const, reason: "network" as const }));
    render(<IngestView view={findMockIngest("waiting")!} actions={actions({ check })} />);
    fireEvent.click(screen.getByRole("button", { name: /^Check installation/ }));
    expect(await screen.findByText("Nothing was changed. Try again.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Check again/ }));
    await waitFor(() => expect(check).toHaveBeenCalledTimes(2));
  });

  it("a second press while checking is ignored", async () => {
    let finish: () => void = () => undefined;
    const check = vi.fn(() => new Promise<{ ok: true; check: { seen: false; seen_at: null } }>((resolve) => (finish = () => resolve({ ok: true, check: { seen: false, seen_at: null } }))));
    render(<IngestView view={findMockIngest("waiting")!} actions={actions({ check })} />);
    const button = screen.getByRole("button", { name: /^Check installation/ });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(check).toHaveBeenCalledTimes(1);
    finish();
    await screen.findByText(/We couldn't see an event yet/);
  });
});

describe("IngestLive reads through the client", () => {
  const ready = findMockIngest("waiting");
  if (ready?.state !== "ready") throw new Error("sample missing");
  const status = ready.status;
  const client = (load: IngestClient["load"]): IngestClient => ({ load, check: async () => ({ ok: true, check: { seen: false, seen_at: null } }) });

  it("loading, then the card", async () => {
    render(<IngestLive client={client(async () => ({ ok: true, value: status }))} />);
    expect(screen.getByText("Loading your measurement setup…")).toBeTruthy();
    expect(await screen.findAllByText("Waiting for first event")).toBeTruthy();
  });

  it("a refused read shows the permission state; a failed one shows the error and Try again reads again", async () => {
    const load = vi.fn<IngestClient["load"]>().mockResolvedValueOnce({ ok: false, reason: "error" }).mockResolvedValueOnce({ ok: true, value: status });
    render(<IngestLive client={client(load)} />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findAllByText("Waiting for first event")).toBeTruthy();
    cleanup();
    render(<IngestLive client={client(async () => ({ ok: false, reason: "denied" }))} />);
    expect(await screen.findByText("Measurement is for founders.")).toBeTruthy();
  });
});

describe("copy and structure, in every state", () => {
  for (const state of MOCK_INGEST_STATES) {
    it(`${state}: no banned wording, no inline style, one h1, valid structure`, () => {
      const out = html(state);
      expect(out).not.toMatch(/guarantee|unlimited|leaderboard/i);
      expect(new DOMParser().parseFromString(out, "text/html").querySelector("[style]")).toBeNull();
      expect(out.split("<h1").length - 1).toBe(1);
      const doc = new DOMParser().parseFromString(`<!doctype html><html lang="en"><head><title>Measurement</title></head><body><main id="main">${out}</main></body></html>`, "text/html");
      expect(auditDocument(doc, { requireLang: true, requireTitle: true, requireMain: true })).toEqual([]);
    });
  }

  it("the preview route 404s for an unknown state", async () => {
    await expect(IngestPreviewPage({ params: Promise.resolve({ state: "nope" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
