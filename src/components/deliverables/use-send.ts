"use client";

import { useEffect, useRef, useState } from "react";
import type { DeliverablesCopyKey } from "@/components/copy/deliverables";
import type { SendResult } from "./mock-deliverable-api";

export type SendPhase = "form" | "sending" | "done" | "locked";

// The shared shape of every deliverable form's send: one in flight at a time, the answers kept on failure, a retry
// that counts attempts, and a notice for a server or network failure. `run` gets the attempt number (1, 2, ...).
export function useSend() {
  const [phase, setPhase] = useState<SendPhase>("form");
  const [notice, setNotice] = useState<DeliverablesCopyKey | null>(null);
  const attempts = useRef(0);

  // Move focus to the new heading when the screen swaps, so a screen reader hears the change.
  useEffect(() => {
    if (phase === "done" || phase === "locked") {
      document.getElementById("dv-heading")?.focus();
      window.scrollTo(0, 0);
    }
  }, [phase]);

  async function send(run: (attempt: number) => Promise<SendResult>): Promise<void> {
    if (phase === "sending") return;
    setNotice(null);
    attempts.current += 1;
    setPhase("sending");
    try {
      const result = await run(attempts.current);
      if (result.ok) setPhase("done");
      else if (result.reason === "locked") setPhase("locked");
      else {
        setNotice("dv.err.server");
        setPhase("form");
      }
    } catch {
      setNotice("dv.err.network");
      setPhase("form");
    }
  }

  return { phase, notice, send };
}
