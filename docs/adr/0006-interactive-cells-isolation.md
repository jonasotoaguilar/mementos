---
title: 0006 Interactive cells run in sandboxed opaque-origin iframes
owner: mementos
sources: [apps/web/src/cells.ts, apps/web/src/components/cells-panel.tsx, apps/server/src/app.ts]
verified: 0000000
status: accepted
---
## Context
CELL-01..05 require explicit per-block execution, inline results/errors, cancellation, bounded execution and isolation from credentials, storage and private data, without treating a Web Worker as a security boundary.

## Decision
Fenced code blocks are listed by `listRunnableBlocks` and stay inert until the user enables the cell (persisted per block in `note.properties.cells`). Enabled cells run inside `<iframe sandbox="allow-scripts">` (no `allow-same-origin`, no popups/forms/top-navigation) with an opaque origin, a strict per-document CSP (`default-src 'none'; connect-src 'none'` for JS/HTML/SQLite; Python only allows the parent origin for its self-hosted runtime), and a per-run nonce message bridge that also verifies `event.source === iframe.contentWindow`. Output is truncated at 10k chars; SQL rows at 200; the parent enforces a per-language timeout (5s JS/HTML, 8s SQLite, 15s Python) and cancellation by destroying the iframe. Runners: JS via `new Function` inside the sandbox, HTML/CSS preview rendered directly in the sandbox, SQLite via locally bundled `sql.js` WASM embedded into the frame, Python via self-hosted Pyodide copied to `public/pyodide` by `scripts/vendor-pyodide.mjs` (no public CDN). No shell commands, compiled Rust or untrusted server-side programs are executed.

## Alternatives considered
- Web Worker: not a security boundary for credentials/storage; iframe sandbox with opaque origin isolates DOM/cookies/storage and CSP removes network.
- Server-side execution: rejected by CELL-05 and privacy goals.

## Consequences
Good: explicit opt-in, credential-free, offline-capable (JS/HTML/SQLite; Python after vendoring), verifiable cancellation/timeout. Bad: Python runtime adds ~14MB static assets and needs CORS headers under `/pyodide/`; heavy compute is bounded only by timeout (no memory quota beyond browser limits).
