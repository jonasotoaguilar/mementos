---
title: PWA install and offline behavior
owner: mementos
sources: [apps/web/vite.config.ts, apps/web/src/outbox.ts, apps/web/src/App.tsx, apps/web/src/cells.ts]
verified: 0000000
status: current
---
Build with `pnpm --filter @mementos/web build`: Vite emits `dist/` plus Workbox service worker (`sw.js`) and manifest (name, icons 192/512, `display: standalone`, `share_target` GET `/#/share` with title/text/url). The server serves `dist/` with SPA fallback and no-cache headers for `index.html`.

Offline scope (PRD §10): capture, drafts and pending operations only — not full workspace replication.
- `apps/web/src/outbox.ts` stores offline captures in IndexedDB (`mementos-offline/outbox`) with a client-generated idempotency key; `flushOutbox()` retries on `online` and after app load, and the server deduplicates by key so reconnects create exactly one note.
- Local drafts (note edits) live in `localStorage` under `mementos:draft:<id>` and are cleared on save; both caches can be disabled in Settings ("Local drafts & offline queue", key `mementos:cache`): when off, captures are not queued offline and drafts are neither written nor restored, and existing draft keys are cleared.
- Interactive cells need no network for JS/HTML/SQLite; Python requires the vendored Pyodide runtime (`scripts/vendor-pyodide.mjs`, generated, gitignored).

## Manual device checklist (Android/tablet, not automated in CI)
1. Serve the built app over HTTPS (Tailscale Serve) and open in Chrome/Safari.
2. Install to home screen; verify standalone launch, 192/512 icons and theme colour `#0a0a0a`.
3. Go offline (airplane mode), capture a note in Inbox → status shows queued; reconnect → exactly one note appears.
4. Share text from another app to Mementos → opens Inbox with the shared text prefilled in Quick capture.
5. Reminders: permission is best-effort (`docs/operations/reminders.md`); the Today agenda must still list reminders without notification permission.
