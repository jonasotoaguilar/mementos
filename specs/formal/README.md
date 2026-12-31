# Formal specifications (Quint)

Typecheck and model-check with `bash scripts/specs-check.sh` (uses `npx @informalsystems/quint`).

| Spec | Invariant | Result (2026-12-31) |
|---|---|---|
| `revisions.qnt` | staleWriterNeverWins | no violation (max 8 steps) |
| `sync.qnt` | noPendingAppliedOverlap | no violation |
| `jobs.qnt` | boundedAttempts, failedIsTerminal | no violation |
| `github.qnt` | singleExternalIssue | no violation |

Formal models complement (not replace) the Vitest and fast-check tests in `apps/server/test/completion.test.ts`.
