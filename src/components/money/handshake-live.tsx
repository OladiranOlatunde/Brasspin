"use client";

import { useCallback, useEffect, useState } from "react";
import { createHandshakeClient } from "./handshake-client";
import { HandshakeScreen, type HandshakeRole, type HandshakeScreenName, type HandshakeView } from "./handshake-screen";

type Props = { dealId: string; role: HandshakeRole; screen: HandshakeScreenName };

// The real screen on a real deal: loads the statement from /api/v1/deals/{dealId}/statement and hands the actions to the
// screen. Until Backend ships the routes (see contract.ts) this shows the error state, never invented numbers.
export function HandshakeLive({ dealId, role, screen }: Props) {
  const [client] = useState(() => createHandshakeClient(dealId));
  const [view, setView] = useState<HandshakeView>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    client.load().then((result) => {
      if (!active) return;
      if (result.ok) setView({ state: "ready", data: result.data });
      else setView({ state: result.reason === "expired" ? "expired" : result.reason === "permission" ? "permission" : "error" });
    });
    return () => {
      active = false;
    };
  }, [client, attempt]);

  const retry = useCallback(() => {
    setView({ state: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  const base = `/${role}/deals/${encodeURIComponent(dealId)}`;
  return (
    <HandshakeScreen
      role={role}
      screen={screen}
      view={view}
      client={client}
      onRetry={retry}
      signInHref={`/sign-in?returnTo=${encodeURIComponent(`${base}/${screen}`)}`}
      hrefs={{ statement: `${base}/statement`, payment: `${base}/payment`, dispute: `${base}/dispute`, receipt: () => `${base}/receipt` }}
    />
  );
}
