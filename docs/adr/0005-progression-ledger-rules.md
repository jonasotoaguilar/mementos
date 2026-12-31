---
title: 0005 Append-only progression ledger with pure rules
owner: mementos
sources: [packages/progression/src/index.ts, packages/domain/src/progression.ts]
verified: 0000000
status: accepted
---
## Context
PRD PROG-01..09 requires idempotent, non-punitive XP from canonical domain events, opt-out and auditable rules.

## Decision
`xp_events` is the append-only source of truth keyed uniquely by `idempotency_key`. Pure rules in `packages/progression` define mapping (Again 0, Hard 4, Good 8, Easy 12 + long-interval bonus; session practice/consistency; ticket Done S/M/L 15/30/50 once; task 5), daily soft cap 150 (50% beyond), weekly challenge cap 100, level curve 100·n per level, ranks and additive achievements. `progressionEnabled=false` stops new awards but keeps ledger exportable. No negative XP, no XP for time/opens/creation, no leaderboards.

## Alternatives considered
- Mutable counter on profile: loses auditability and idempotency.
- Stored level/rank: derivable from ledger; storing duplicates truth.

## Consequences
Good: exactly-once awards via unique key; tests exercise the rules. Bad: summary computes from ledger (acceptable for personal scale).
