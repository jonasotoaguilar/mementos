# Mementos

Private, self-hosted, Markdown-first, agent-native personal workspace: capture → organize, study → review, plan → execute.

- Product requirements: `PRD.md` · implementation plan: `docs/implementation-plan.md`
- Architecture docs: `docs/README.md` (ADRs, C4, API, security, operations, features)
- Code: `apps/{server,web,cli,mcp}` · `packages/{contracts,client,domain,markdown,templates,study,progression,ui}`
- Design system: `design/mementos-p5/` + final assets in `assets/`

## Quick start

```sh
pnpm install
pnpm dev            # API + static web on http://127.0.0.1:8787
pnpm dev:demo       # local test mode: auto-login as tester + optional demo seed (MEMENTOS_SEED_DEMO=1)
pnpm dev:web        # Vite dev server on http://127.0.0.1:5173 (proxies /api)
pnpm test           # Vitest suites across the workspace
pnpm typecheck
pnpm lint           # oxlint
pnpm format:check   # oxfmt
pnpm docs:check
pnpm specs:check    # Quint model checking (revisions, sync, jobs, github)
pnpm eval:retrieval # lexical retrieval benchmark
pnpm test:e2e       # Playwright E2E + axe accessibility (needs Chromium; build web first)
```

First run: open the web app and create the local account. CLI: `pnpm mementos --help` (set `MEMENTOS_URL` and `MEMENTOS_TOKEN` from a token created in Settings). MCP: `apps/mcp/src/index.ts` (stdio) or `apps/mcp/src/http.ts` (loopback Streamable HTTP), skill in `apps/mcp/skill.md`.

Deployment: `deploy/docker-compose.yml` bound to loopback, published through Tailscale Serve only (`deploy/tailscale-serve.md`); backups via `deploy/scripts/backup.sh`.
