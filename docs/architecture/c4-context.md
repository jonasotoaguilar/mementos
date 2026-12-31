---
title: C4 context
owner: mementos
sources: [PRD.md, apps/server/src/app.ts]
verified: 0000000
status: current
---
```mermaid
flowchart LR
  Owner[Single owner] --> Web[Web PWA]
  Owner --> CLI[mementos CLI]
  Agent[External coding agent] --> MCP[MCP server]
  Web --> Server[Mementos server]
  CLI --> Server
  MCP --> Server
  Server --> DB[(SQLite + uploads)]
  Server --> GitHub[GitHub API optional]
  Server --> GCal[Google Calendar API optional]
```
All clients use the same HTTP API and permissions (PRD §3.6). Integrations are outbound-only; no public webhooks.
