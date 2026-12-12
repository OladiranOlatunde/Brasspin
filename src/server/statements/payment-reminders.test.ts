import { describe, expect, it } from "vitest";
import { PAYMENT_OVERDUE_DAYS, PAYMENT_REMINDER_DAYS } from "@/config/constants";
import { createPaymentReminders, type PaymentStageChange } from "@/server/statements/payment-reminders";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function setup() {
  const seen: PaymentStageChange[] = [];
  const run = createPaymentReminders({ repo: { apply: async (change) => (seen.push(change), ["d1", "d2"]) } });
  return { run, seen };
}

describe("payment reminders (T10)", () => {
  it("constants are the PRD's C-12 and C-13", () => {
    expect([PAYMENT_REMINDER_DAYS, PAYMENT_OVERDUE_DAYS]).toEqual([7, 14]);
  });

  it("a statement issued 7 days ago is due for the reminder; one issued 6d23h ago is not", async () => {
    const { run, seen } = setup();
    expect(await run.run("reminder", "statement_issued", { now: NOW, limit: 5, requestId: "r" })).toBe(2);
    const cutoff = seen[0]?.issuedBefore.getTime() ?? Number.NaN;
    expect(cutoff).toBe(NOW.getTime() - 7 * DAY);
    const issuedAt = (ago: number) => NOW.getTime() - ago;
    expect(issuedAt(7 * DAY) <= cutoff).toBe(true);
    expect(issuedAt(7 * DAY - HOUR) <= cutoff).toBe(false);
  });

  it("the overdue cutoff is 14 days: 14d is due, 13d23h is not", async () => {
    const { run, seen } = setup();
    await run.run("overdue", "statement_issued", { now: NOW, limit: 5, requestId: "r" });
    const cutoff = seen[0]?.issuedBefore.getTime() ?? Number.NaN;
    expect(cutoff).toBe(NOW.getTime() - 14 * DAY);
    expect(NOW.getTime() - 14 * DAY <= cutoff).toBe(true);
    expect(NOW.getTime() - (14 * DAY - HOUR) <= cutoff).toBe(false);
    expect(seen[0]).toMatchObject({ stage: "overdue", dealStatus: "statement_issued", limit: 5, requestId: "r" });
  });
});
