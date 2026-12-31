---
title: Security and supply-chain checks
owner: mementos
sources: [.github/workflows/security.yml, deploy/Dockerfile, pnpm-lock.yaml]
verified: 0000000
status: current
---
Automated on push/PR and weekly via `.github/workflows/security.yml`:
- **Gitleaks** — committed secrets scan (`gitleaks/gitleaks-action`).
- **OSV-Scanner** — dependency vulnerabilities from `pnpm-lock.yaml` (`google/osv-scanner-action`).
- **Trivy** — filesystem vulnerability scan, fails on unfixed CRITICAL/HIGH (`aquasecurity/trivy-action`).
- **actionlint** — workflow linting (`raven-actions/actionlint`).
- **Hadolint** — `deploy/Dockerfile` linting (`hadolint/hadolint-action`).

Updates: `renovate.json` groups npm non-major and GitHub Actions updates; Dependabot is also enabled on the repository. Local equivalents: `pnpm audit --prod`, `pnpm test`, `pnpm typecheck`, `bash scripts/specs-check.sh`, `node docs/tools/docs-check.mjs`.

Application-level checks live in tests: Markdown XSS sanitization (`packages/markdown`), upload validation/traversal (`apps/server/test/api.test.ts`), publication secret/private-path blocking (`apps/server/test/completion.test.ts`), agent token scopes + CSRF (`apps/server/test/api.test.ts`), interactive-cell CSP/sandbox/timeout (`e2e/core.spec.ts`).
