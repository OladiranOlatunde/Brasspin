"use client";

import { useState } from "react";
import { PAYMENT_HANDSHAKE_COPY as copy } from "@/components/copy/payment-handshake";
import { InlineNotice } from "@/components/kit/inline-notice";
import { HandshakeScreen } from "./handshake-screen";
import { sampleClient, type MockMoney } from "./mock-handshake";

// Review aid: the screen with a sample client that reaches nothing.
export function MoneyPreview({ mock }: { mock: MockMoney }) {
  const [client] = useState(() => sampleClient(mock.view.state === "ready" ? mock.view.data : { deal_id: "sample", currency: "USD", startup_name: "", creator_name: "", status: "statement_issued", versions: [], acknowledged_version: null, payment: null, respond_by: null, dispute: null, receipt_id: null }));
  return (
    <div className="flex flex-col gap-4">
      <InlineNotice tone="info">{copy["ph.sample"]}</InlineNotice>
      <HandshakeScreen
        role={mock.role}
        screen={mock.screen}
        view={mock.view}
        client={client}
        hrefs={{ statement: "/preview/money/founder-statement-issued", payment: "/preview/money/founder-payment-issued", dispute: "/preview/money/creator-dispute-marked", receipt: () => "/preview/money/creator-payment-completed" }}
      />
    </div>
  );
}
