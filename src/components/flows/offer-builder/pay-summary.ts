import { fillCopy } from "@/components/copy/fill-copy";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { formatCents, multiplyCents } from "@/components/money/currency";
import { OFFER_LIMITS } from "./offer-limits";

export type PaySummary = {
  sentence: string;
  total: string;
  maxLine: string;
  timing: string;
};

// A display of the terms the founder typed (flat fee only). The real maximum exposure comes from the
// settlement engine once it exists; this must then call it instead (AGENTS.md section 4, rule 3).
export function summarisePay(flatPayCents: number | null, slots: number): PaySummary | null {
  if (flatPayCents === null || !Number.isInteger(flatPayCents) || flatPayCents < 0) return null;
  if (!Number.isInteger(slots) || slots < 1 || slots > OFFER_LIMITS.MAX_SLOTS_PER_OFFER) return null;
  const totalText = formatCents(multiplyCents(flatPayCents, slots));
  return {
    sentence: fillCopy(copy["ob.pay.sentence"], { amount: formatCents(flatPayCents) }),
    total:
      slots === 1
        ? fillCopy(copy["ob.pay.total.one"], { total: totalText })
        : fillCopy(copy["ob.pay.total.many"], { slots, total: totalText }),
    maxLine: fillCopy(copy["ob.pay.max"], { amount: totalText }),
    timing: fillCopy(copy["ob.pay.timing"], { days: OFFER_LIMITS.DEFAULT_PAYMENT_DAYS }),
  };
}
