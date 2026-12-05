import { describe, expect, it } from "vitest";
import { splitTasks } from "@/components/dashboard/next-task";
import { SAMPLE_TODAY } from "@/components/dashboard/sample";
import { autoApproveOn, deliverableTasks } from "./deliverable-tasks";
import { DELIVERABLE_STATES, EVIDENCE_STATES } from "./deliverable-types";
import { MOCK_DEAL, findMockDeal, findMockDeliverable } from "./mock-deliverables";

describe("sample deal", () => {
  it("has a deliverable in every state of PRD 10.5.4 and every evidence state of US-09", () => {
    expect(new Set(MOCK_DEAL.deliverables.map((d) => d.state))).toEqual(new Set(DELIVERABLE_STATES));
    expect(new Set(MOCK_DEAL.deliverables.flatMap((d) => (d.evidence ? [d.evidence.state] : [])))).toEqual(
      new Set(EVIDENCE_STATES),
    );
  });

  it("numbers deliverables 1 to N with no gaps", () => {
    expect(MOCK_DEAL.deliverables.map((d) => d.n)).toEqual(MOCK_DEAL.deliverables.map((_, i) => i + 1));
  });

  it("only uses real dates and https links", () => {
    for (const d of MOCK_DEAL.deliverables) {
      expect(d.dueOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const url of [d.draftLink, ...d.posts.map((p) => p.url)]) {
        if (url) expect(url.startsWith("https://")).toBe(true);
      }
    }
  });

  it("finds a deliverable by deal and number, and rejects anything else", () => {
    expect(findMockDeliverable("sample", "3")?.deliverable.state).toBe("draft_submitted");
    expect(findMockDeliverable("sample", "99")).toBeNull();
    expect(findMockDeliverable("sample", "03x")).toBeNull();
    expect(findMockDeliverable("other", "1")).toBeNull();
    expect(findMockDeal("constructor")).toBeNull();
  });
});

describe("deliverableTasks", () => {
  const tasks = deliverableTasks(MOCK_DEAL);

  it("asks for what the creator owns, and nothing for what waits on the founder or is finished", () => {
    const ids = tasks.map((t) => t.id).sort();
    expect(ids).toEqual(
      ["draft:2", "draft:4", "post:1", "post:5", "fix:7", "numbers:8", "numbers:13", "numbers:14"].sort(),
    );
  });

  it("ranks numbers the creator must report first, then the urgent deadlines", () => {
    const split = splitTasks(tasks, SAMPLE_TODAY);
    expect(split.next?.kind).toBe("money");
    expect(split.next?.id).toBe("numbers:13");
    const urgent = split.others.slice(0, 3).map((t) => t.id);
    expect(urgent).toContain("fix:7");
    expect(split.hidden).toBe(tasks.length - 1 - split.others.length);
  });

  it("carries the founder's note on a change or fix request, and the fix deadline", () => {
    expect(tasks.find((t) => t.id === "draft:4")?.detail).toBe("Show the install step earlier, before the first result.");
    expect(tasks.find((t) => t.id === "fix:7")).toMatchObject({ dueOn: "2026-12-05", actionLabel: "Resubmit your post" });
  });

  it("links to the right screens", () => {
    expect(tasks.find((t) => t.id === "post:1")?.href).toBe("/creator/deals/sample/deliverables/1");
    expect(tasks.find((t) => t.id === "numbers:8")?.href).toBe("/creator/deals/sample/deliverables/8/evidence");
  });
});

describe("autoApproveOn", () => {
  it("is three days after the post", () => {
    expect(autoApproveOn("2026-12-01")).toBe("2026-12-04");
    expect(autoApproveOn("2026-12-30")).toBe("2027-01-02");
    expect(autoApproveOn("nope")).toBeNull();
  });
});
