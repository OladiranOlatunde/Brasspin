import { INGEST_LATE_EVENT_GRACE_HOURS, PIXEL_CLOCK_SKEW_SECONDS } from "@/config/constants";

// Decides whether a stored event counts (PRD 10.9 IR-03, IR-04, IR-05, C-52). Pure. A reason means "stored, not
// counted"; null means counted. The first rule that applies wins, in this order.
export const EXCLUDED = {
  notAConversion: "not_a_conversion",
  test: "test",
  unknownRef: "unknown_ref",
  futureTimestamp: "future_timestamp",
  timeTravel: "time_travel",
  lateEvent: "late_event",
} as const;

export type ClassifyInput = {
  type: string;
  test: boolean;
  fromLocalhost: boolean;
  // The click token resolved to a click on this startup's link. False when absent or unknown.
  refResolved: boolean;
  occurredAt: Date;
  receivedAt: Date;
  // The earliest click recorded on the resolved link, when there is one.
  firstClickAt: Date | null;
};

export function exclusionReason(input: ClassifyInput): string | null {
  // Verify and ping prove the pixel is installed; they are not conversions and never count.
  if (input.type === "verify" || input.type === "ping") return EXCLUDED.notAConversion;
  // IR-05
  if (input.test || input.fromLocalhost) return EXCLUDED.test;
  // IR-03
  if (!input.refResolved) return EXCLUDED.unknownRef;
  // A clock further ahead than the signature skew allows cannot be a real moment of conversion.
  if (input.occurredAt.getTime() > input.receivedAt.getTime() + PIXEL_CLOCK_SKEW_SECONDS * 1000) return EXCLUDED.futureTimestamp;
  // IR-04
  if (input.firstClickAt !== null && input.occurredAt.getTime() < input.firstClickAt.getTime()) return EXCLUDED.timeTravel;
  // C-52: an event that happened more than the grace before it arrived is too late to count. The measurement window
  // itself (out_of_window) is applied at settlement.
  if (input.occurredAt.getTime() < input.receivedAt.getTime() - INGEST_LATE_EVENT_GRACE_HOURS * 3_600_000) return EXCLUDED.lateEvent;
  return null;
}
