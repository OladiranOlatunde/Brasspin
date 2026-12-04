import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DealList } from "./deal-list";
import type { DealRow } from "./deal-types";
import type { DashTask } from "./next-task";
import { NextThingCard } from "./next-thing-card";
import { TaskList } from "./task-list";

const TODAY = "2026-12-03";

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

const TASK: DashTask = {
  id: "t1",
  kind: "money",
  title: "Mark the statement paid",
  detail: "Ada Quill is waiting for $350.00.",
  dueOn: "2026-12-04",
  href: "/founder/deals",
  actionLabel: "Open statement",
};

describe("NextThingCard", () => {
  it("shows the task, its deadline and one ink button", () => {
    const html = render(<NextThingCard task={TASK} todayIso={TODAY} quiet={{ body: "x" }} />);
    expect(count(html, "<h2")).toBe(1);
    expect(html).toContain("Mark the statement paid");
    expect(html).toContain("Ada Quill is waiting for $350.00.");
    expect(html).toContain("Due tomorrow");
    expect(html).toContain('href="/founder/deals"');
    expect(html).toContain("Open statement");
    expect(count(html, "text-on-primary")).toBe(1);
    expect(html).toContain('aria-labelledby="next-thing"');
  });

  it("says nothing needs you, calmly, and shows the given next action instead of an ink button", () => {
    const html = render(
      <NextThingCard task={null} todayIso={TODAY} quiet={{ body: "Your offer has 2 spots left.", action: <a href="/x">Share</a> }} />,
    );
    expect(html).toContain("Nothing needs you");
    expect(html).toContain("Your offer has 2 spots left.");
    expect(html).toContain('href="/x"');
    expect(count(html, "text-on-primary")).toBe(0);
  });

  it("works with no detail and no due date", () => {
    const html = render(<NextThingCard task={{ ...TASK, detail: undefined, dueOn: undefined }} todayIso={TODAY} quiet={{ body: "x" }} />);
    expect(html).not.toContain("Due ");
  });
});

describe("TaskList", () => {
  const tasks: DashTask[] = [
    { ...TASK, id: "a", title: "First", dueOn: undefined, detail: undefined, kind: "other" },
    { ...TASK, id: "b", title: "Second", dueOn: "2026-12-10", kind: "other" },
  ];

  it("lists tasks as underlined links with their deadlines", () => {
    const html = render(<TaskList tasks={tasks} hidden={0} allHref="/founder/deals" todayIso={TODAY} />);
    expect(count(html, "<li")).toBe(2);
    expect(html).toContain("underline");
    expect(html).toContain("Due Thu 10 Dec 2026");
    expect(html).not.toContain("See all");
  });

  it("offers See all with the count when more are hidden", () => {
    const html = render(<TaskList tasks={tasks} hidden={3} allHref="/founder/deals" todayIso={TODAY} />);
    expect(html).toContain("3 more");
    expect(html).toContain("See all");
    expect(html).toContain('href="/founder/deals"');
  });

  it("renders nothing for an empty list", () => {
    expect(render(<TaskList tasks={[]} hidden={0} allHref="/x" todayIso={TODAY} />)).toBe("");
  });
});

function row(over: Partial<DealRow> & { kind: DealRow["kind"]; status: string }): DealRow {
  return {
    id: "r1",
    offerTitle: "Launch video",
    counterpart: "Ada Quill",
    payCents: 35000,
    updatedOn: "2026-12-01",
    href: "/founder/deals/r1",
    ...over,
  } as DealRow;
}

describe("DealList", () => {
  it("shows the offer as a link, the other party, pay with two decimals and the date", () => {
    const html = render(<DealList role="founder" todayIso={TODAY} rows={[row({ kind: "deal", status: "active" })]} />);
    expect(html).toContain("Launch video");
    expect(html).toContain("Ada Quill");
    expect(html).toContain("$350<span");
    expect(html).toContain(">.00</span>");
    expect(html).toContain("In progress");
    expect(html).toContain("Updated Tue 1 Dec 2026");
    expect(html).toContain("underline");
  });

  it("says who has the next move from each side", () => {
    const submitted = row({ kind: "application", status: "submitted" });
    expect(render(<DealList role="founder" todayIso={TODAY} rows={[submitted]} />)).toContain("Waiting on you");
    expect(render(<DealList role="creator" todayIso={TODAY} rows={[submitted]} />)).toContain("Waiting on Ada Quill");
    expect(render(<DealList role="creator" todayIso={TODAY} rows={[row({ kind: "deal", status: "completed" })]} />)).not.toContain(
      "Waiting on",
    );
  });

  it("uses a status colour with an icon and a label only for money marked paid and for a dispute", () => {
    const paid = render(<DealList role="founder" todayIso={TODAY} rows={[row({ kind: "deal", status: "paid_marked" })]} />);
    expect(paid).toContain("bg-provisional-tint");
    expect(paid).toContain("Marked paid");
    expect(paid).toContain("<svg");
    const disputed = render(<DealList role="founder" todayIso={TODAY} rows={[row({ kind: "deal", status: "disputed" })]} />);
    expect(disputed).toContain("bg-disputed-tint");
    const plain = render(<DealList role="founder" todayIso={TODAY} rows={[row({ kind: "deal", status: "completed" })]} />);
    expect(plain).not.toContain("-tint");
  });

  it("shows a deadline before the update date", () => {
    const html = render(<DealList role="creator" todayIso={TODAY} rows={[row({ kind: "deal", status: "awaiting_confirmation", dueOn: "2026-12-05" })]} />);
    expect(html).toContain("Due Sat 5 Dec 2026 · Updated");
  });

  it("renders no ink button", () => {
    expect(count(render(<DealList role="founder" todayIso={TODAY} rows={[row({ kind: "deal", status: "active" })]} />), "text-on-primary")).toBe(0);
  });
});
