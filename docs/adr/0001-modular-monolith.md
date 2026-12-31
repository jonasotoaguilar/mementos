---
title: 0001 Modular monolith with shared domain packages
owner: mementos
sources: [pnpm-workspace.yaml, packages/domain/src/index.ts]
verified: 0000000
status: accepted
---
## Context
Web, CLI and MCP must share contracts, validation and business rules (PRD §8, §9.2). A single small home server must stay easy to deploy.

## Decision
One repository with a pnpm workspace: `apps/{server,web,cli,mcp}` and `packages/{contracts,client,domain,markdown,templates,study,progression,ui}`. Domain services live in `packages/domain`; adapters validate with `packages/contracts` and call services.

## Alternatives considered
- Microservices or separate API per client: rejected (operational footprint, duplicated rules).
- Logic in HTTP handlers: rejected (CLI/MCP need the same behavior).

## Consequences
Good: one process, one database, shared types. Bad: no independent scaling (not needed for a personal workspace).
