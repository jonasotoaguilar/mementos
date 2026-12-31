---
title: C4 containers
owner: mementos
sources: ["apps/**", "packages/**", pnpm-workspace.yaml]
verified: 0000000
status: current
---
```mermaid
flowchart TB
  subgraph apps
    Web[apps/web React+Vite PWA]
    Server[apps/server Fastify API]
    CLI[apps/cli Commander]
    MCP[apps/mcp MCP stdio+HTTP]
  end
  subgraph packages
    Contracts[contracts Zod schemas]
    Client[client fetch wrapper]
    Domain[domain services + SQLite]
    Markdown[markdown render/sanitize]
    Templates[templates built-ins + validation]
    Study[study ts-fsrs]
    Progression[progression XP rules]
    UI[ui design tokens + components]
  end
  Web --> Client
  CLI --> Client
  MCP --> Client
  Client --> Server
  Server --> Domain
  Domain --> Markdown
  Domain --> Templates
  Domain --> Study
  Domain --> Progression
  Domain --> SQLite[(node:sqlite)]
  Web --> UI
```
Domain logic is framework-independent (`packages/domain`); routes in `apps/server/src/app.ts` are thin adapters that validate with `packages/contracts` and call services.
