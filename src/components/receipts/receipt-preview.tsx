"use client";

import { RECEIPT_COPY as copy } from "@/components/copy/receipts";
import { InlineNotice } from "@/components/kit/inline-notice";
import { sampleReceiptActions } from "./mock-receipts";
import { ReceiptView } from "./receipt-view";
import type { ReceiptScreen } from "./receipt-model";

// Review aid: a receipt state on sample data, with actions that change nothing.
export function ReceiptPreview({ screen }: { screen: ReceiptScreen }) {
  return (
    <div className="flex flex-col gap-4">
      <InlineNotice tone="info">{copy["rc.sample"]}</InlineNotice>
      <ReceiptView screen={screen} actions={sampleReceiptActions} returnPath="/preview/receipt/creator" dealsHref="/" />
    </div>
  );
}
