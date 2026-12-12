"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Loaded } from "./results-api";

export type Remote<T> = { state: "loading" } | { state: "error" } | { state: "denied" } | { state: "expired" } | { state: "ready"; value: T };

// Loads once on mount and again on retry. A reply that arrives after the screen has gone is dropped.
export function useLoaded<T>(load: () => Promise<Loaded<T>>): { remote: Remote<T>; retry: () => void; replace: (value: T) => void } {
  const [remote, setRemote] = useState<Remote<T>>({ state: "loading" });
  const alive = useRef(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  const run = useCallback(async () => {
    let result: Loaded<T>;
    try {
      result = await loadRef.current();
    } catch {
      result = { ok: false, reason: "error" };
    }
    if (!alive.current) return;
    if (result.ok) setRemote({ state: "ready", value: result.value });
    else if (result.reason === "denied") setRemote({ state: "denied" });
    else if (result.reason === "expired") setRemote({ state: "expired" });
    else setRemote({ state: "error" });
  }, []);

  useEffect(() => {
    alive.current = true;
    void run();
    return () => {
      alive.current = false;
    };
  }, [run]);

  const retry = useCallback(() => {
    setRemote({ state: "loading" });
    void run();
  }, [run]);

  return { remote, retry, replace: (value) => setRemote({ state: "ready", value }) };
}
