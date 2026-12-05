# Handover

## frontend/pwa (B4)

- Added the App Router manifest, 192/512 px and maskable PNG icons, a 180 px Apple touch icon, install metadata, and `/~offline` fallback page.
- Added a static service worker and registration/update prompt. It caches static Next assets and a limited set of public pages; API, `/try`, checkout/auth routes, non-GET requests, and token-bearing URLs bypass caching. Consequential actions are not queued.
- No `next.config.ts` or dependency changes. Build/production PWA verification remains unrun because dependencies are unavailable in the worktree.
- Needs another lane: QA production-build/offline browser coverage. Opt-in private deal caching, sign-out purge, install guidance, and in-app install prompt are separate PWA requirements outside B4's manifest/icons/offline-page slice; FES-001 §13 details them.
