---
title: Progression
owner: mementos
sources: [packages/progression/src/index.ts, packages/domain/src/progression.ts]
verified: 0000000
status: current
---
```mermaid
flowchart LR
  Review[review_logs] -->|Recall XP| Ledger[(xp_events)]
  Ticket[Ticket → Done once] -->|Craft XP by effort| Ledger
  Task[Task completed] -->|Craft XP| Ledger
  Session[Session completed] -->|Practice + Consistency| Ledger
  Ledger --> Level[computeLevel]
  Ledger --> Skills[computeSkillSummaries]
  Ledger --> Achievements[evaluateAchievements - additive]
  Challenges -->|completed only| Ledger
```
Rules live in `packages/progression`; idempotency uses the unique `xp_events.idempotency_key`. Daily soft cap 150 (beyond: 50%), weekly challenge cap 100. `POST/PATCH /profile` toggles `progressionEnabled`; disabling stops awards while keeping the ledger exportable.

Additional canonical events: Consistency return bonus (+5) after 5+ inactive days, once per day; knowledge milestones (guide complete +10, verified source +3) idempotent per note/notebook.
