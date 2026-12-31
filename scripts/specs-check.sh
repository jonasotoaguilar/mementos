#!/usr/bin/env bash
# Formal verification: typecheck and model-check the Quint specifications.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
Q="${QUINT_BIN:-npx --yes @informalsystems/quint}"
check() { echo "== $1 ($2)"; $Q typecheck "$1" >/dev/null; $Q run "$1" --invariant="$2" --max-steps="${3:-8}" | grep -E "No violation|violat|error" | head -2; }
check specs/formal/revisions.qnt staleWriterNeverWins 8
check specs/formal/sync.qnt noPendingAppliedOverlap 8
check specs/formal/jobs.qnt boundedAttempts 8
check specs/formal/jobs.qnt failedIsTerminal 8
check specs/formal/github.qnt singleExternalIssue 8
echo "formal specs verified"
