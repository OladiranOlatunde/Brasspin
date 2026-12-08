import { describe, expect, it } from "vitest";
import { SAMPLE_PAGES } from "../../../e2e/helpers/sample-pages";
import { MOCK_ACCEPT_STATES, MOCK_FOUNDER_STATES } from "./mock-invites";

// The structural audit visits every sample page. A state added to the mocks and not to the audit list would go unaudited.
describe("the audit visits every invite state", () => {
  const paths = new Set(SAMPLE_PAGES.map((page) => page.path));
  it.each(MOCK_ACCEPT_STATES)("creator invite: %s", (state) => expect(paths.has(`/preview/invite/${state}`)).toBe(true));
  it.each(MOCK_FOUNDER_STATES)("founder invite: %s", (state) => expect(paths.has(`/preview/founder-invite/${state}`)).toBe(true));
  it("and lists no state the mocks do not have", () => {
    const listed = SAMPLE_PAGES.filter((page) => page.path.startsWith("/preview/invite/")).map((page) => page.path.split("/").pop());
    expect(listed.sort()).toEqual([...MOCK_ACCEPT_STATES].sort());
  });
});
