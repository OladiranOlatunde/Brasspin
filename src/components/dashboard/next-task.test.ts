import { describe, expect, it } from "vitest";
import { DASHBOARD_LIMITS } from "./dashboard-limits";
import { rankTasks, splitTasks, type DashTask, type TaskKind } from "./next-task";

const TODAY = "2026-12-03";

function task(id: string, kind: TaskKind, dueOn?: string): DashTask {
  return { id, kind, title: id, dueOn, href: `/x/${id}`, actionLabel: "Go" };
}

const ids = (tasks: readonly DashTask[]) => tasks.map((t) => t.id);

describe("rankTasks (FES-001 section 12.4)", () => {
  it("puts money first, then a deadline within two days, then applicants, then the rest", () => {
    const ranked = rankTasks(
      [
        task("other", "other"),
        task("applicant", "applicant"),
        task("soon", "other", "2026-12-05"),
        task("money", "money"),
      ],
      TODAY,
    );
    expect(ids(ranked)).toEqual(["money", "soon", "applicant", "other"]);
  });

  it("treats the boundary: two days out is urgent, three is not", () => {
    expect(ids(rankTasks([task("applicant", "applicant"), task("two", "other", "2026-12-05")], TODAY))).toEqual([
      "two",
      "applicant",
    ]);
    expect(ids(rankTasks([task("applicant", "applicant"), task("three", "other", "2026-12-06")], TODAY))).toEqual([
      "applicant",
      "three",
    ]);
  });

  it("treats an overdue task as urgent", () => {
    expect(ids(rankTasks([task("applicant", "applicant"), task("late", "other", "2026-12-01")], TODAY))).toEqual([
      "late",
      "applicant",
    ]);
  });

  it("lets money outrank an urgent deadline, and an urgent applicant outrank a plain one", () => {
    expect(ids(rankTasks([task("soon", "other", "2026-12-04"), task("money", "money", "2026-12-30")], TODAY))).toEqual([
      "money",
      "soon",
    ]);
    expect(ids(rankTasks([task("plain", "applicant"), task("urgent", "applicant", "2026-12-04")], TODAY))).toEqual([
      "urgent",
      "plain",
    ]);
  });

  it("breaks ties by the earlier date, then by id", () => {
    expect(ids(rankTasks([task("b", "money", "2026-12-09"), task("a", "money", "2026-12-08")], TODAY))).toEqual(["a", "b"]);
    expect(ids(rankTasks([task("b", "money"), task("a", "money")], TODAY))).toEqual(["a", "b"]);
    expect(ids(rankTasks([task("b", "other", "2026-12-20"), task("a", "other")], TODAY))).toEqual(["b", "a"]);
  });

  it("is deterministic and does not change its input", () => {
    const input = [task("b", "other"), task("a", "money")];
    const copy = [...input];
    expect(ids(rankTasks(input, TODAY))).toEqual(ids(rankTasks([...input].reverse(), TODAY)));
    expect(input).toEqual(copy);
  });

  it("ignores a malformed due date instead of failing", () => {
    expect(ids(rankTasks([task("bad", "other", "soon"), task("applicant", "applicant")], TODAY))).toEqual([
      "applicant",
      "bad",
    ]);
  });
});

describe("splitTasks", () => {
  it("has no next task when the list is empty", () => {
    expect(splitTasks([], TODAY)).toEqual({ next: null, others: [], hidden: 0 });
  });

  it("returns one next task and nothing else for a single task", () => {
    const split = splitTasks([task("only", "other")], TODAY);
    expect(split.next?.id).toBe("only");
    expect(split.others).toEqual([]);
    expect(split.hidden).toBe(0);
  });

  it("shows at most five others and counts the rest", () => {
    const many = Array.from({ length: 9 }, (_, i) => task(`t${i}`, "other"));
    const split = splitTasks(many, TODAY);
    expect(split.others).toHaveLength(DASHBOARD_LIMITS.OTHER_TASKS_MAX);
    expect(split.hidden).toBe(9 - 1 - DASHBOARD_LIMITS.OTHER_TASKS_MAX);
    expect(split.next?.id).toBe("t0");
  });

  it("shows six tasks with none hidden", () => {
    const six = Array.from({ length: 6 }, (_, i) => task(`t${i}`, "other"));
    const split = splitTasks(six, TODAY);
    expect(split.others).toHaveLength(5);
    expect(split.hidden).toBe(0);
  });
});
