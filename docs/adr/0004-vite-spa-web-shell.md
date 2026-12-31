---
title: 0004 Vite React SPA for the web shell instead of TanStack Start
owner: mementos
sources: [apps/web/vite.config.ts, apps/web/src/main.tsx, apps/server/src/app.ts]
verified: 0000000
status: accepted
---
## Context
PRD prefers TanStack Start; the server contract must remain framework independent (Fastify + REST). The shell needs PWA install, offline capture and fast local builds.

## Decision
Ship `apps/web` as a Vite + React + Tailwind v4 SPA served by `apps/server` (static `apps/web/dist` with SPA fallback), with `vite-plugin-pwa` for the service worker/manifest, `idb` outbox for offline capture and `@mementos/markdown` for live preview. Routing uses a small hash router; server state uses the shared client.

## Alternatives considered
- TanStack Start: SSR not needed for a private single-user app; adds framework lock-in to the server.
- Next.js/Remix: extra runtime and build surface.

## Consequences
Good: static bundle, offline-first PWA, one API surface for all clients. Bad: no SSR; richer routing/form libs can be adopted incrementally.
