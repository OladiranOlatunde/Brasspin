"use client";

import { useEffect, useState } from "react";
import { PWA_COPY } from "@/components/copy/pwa";

export function RegisterServiceWorker() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration;
    let active = true;
    navigator.serviceWorker.register("/sw.js").then((result) => {
      if (!active) return;
      registration = result;
      const check = () => {
        if (registration.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting);
      };
      check();
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        installing?.addEventListener("statechange", check);
      });
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  function refresh() {
    if (!waiting) return;
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    waiting.postMessage({ type: "SKIP_WAITING" });
  }

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.data?.type === "SW_WAITING") setWaiting(event.data.worker as ServiceWorker);
    }
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, []);

  return waiting ? <aside className="fixed inset-x-4 top-4 z-50 mx-auto flex max-w-xl items-center justify-between gap-4 rounded-lg border border-line bg-paper p-4 shadow-lg" role="status">
    <span>{PWA_COPY["pwa.update.banner"]}</span>
    <button className="rounded-md bg-ink px-4 py-2 font-medium text-paper" type="button" onClick={refresh}>{PWA_COPY["pwa.update.action"]}</button>
  </aside> : null;
}
