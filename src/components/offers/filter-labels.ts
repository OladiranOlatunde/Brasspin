import { fillCopy } from "@/components/copy/fill-copy";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { formatCents } from "@/components/money/currency";
import { subtractCents } from "@/lib/money";
import type { PayBucket } from "./offer-filters";

// "Under $100.00", "$100.00 to $249.99", "$250.00 and up": always two decimals (FES-001 DR-34).
export function payBucketLabel(bucket: PayBucket): string {
  if (bucket.belowCents === null) {
    return fillCopy(copy["board.pay.over"], { min: formatCents(bucket.minCents) });
  }
  if (bucket.minCents === 0) {
    return fillCopy(copy["board.pay.under"], { max: formatCents(bucket.belowCents) });
  }
  return fillCopy(copy["board.pay.between"], {
    min: formatCents(bucket.minCents),
    max: formatCents(subtractCents(bucket.belowCents, 1)),
  });
}
