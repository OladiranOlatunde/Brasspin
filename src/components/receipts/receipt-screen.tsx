"use client";

import { useState } from "react";
import { createReceiptActions } from "./receipt-api";
import { ReceiptView } from "./receipt-view";
import type { ReceiptScreen } from "./receipt-model";

// The browser half of the receipt pages: the server's answer plus the sharing and feedback actions. A page with no
// receipt to act on (none, error, public) gets actions that are never called.
export function ReceiptScreenClient({ screen, returnPath, dealsHref }: { screen: ReceiptScreen; returnPath: string; dealsHref: string }) {
  const receiptId = screen.state === "issued" ? screen.data.receipt.id : "none";
  const [actions] = useState(() => createReceiptActions(receiptId));
  return <ReceiptView screen={screen} actions={actions} returnPath={returnPath} dealsHref={dealsHref} />;
}
