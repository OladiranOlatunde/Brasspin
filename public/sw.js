const SHELL_CACHE = "brasspin-shell-v1";
const PUBLIC_CACHE = "brasspin-public-v1";
const OFFLINE_URL = "/~offline";
const PUBLIC_PAGES = [/^\/$/, /^\/offers\/?$/, /^\/offers\/[^/]+\/?$/];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.add(OFFLINE_URL)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("brasspin-") && ![SHELL_CACHE, PUBLIC_CACHE].includes(key)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (/^\/(api|try|checkout|auth)(\/|$)/.test(url.pathname) || url.searchParams.has("token")) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }));
    return;
  }

  if (request.mode !== "navigate") return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (PUBLIC_PAGES.some((pattern) => pattern.test(url.pathname)) && response.ok && !/private|no-store/i.test(response.headers.get("cache-control") || "")) {
        const cache = await caches.open(PUBLIC_CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const publicPage = PUBLIC_PAGES.some((pattern) => pattern.test(url.pathname));
      if (publicPage) {
        const cached = await (await caches.open(PUBLIC_CACHE)).match(request);
        if (cached) return cached;
      }
      return (await caches.match(OFFLINE_URL)) || Response.error();
    }
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
