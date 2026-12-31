---
title: Knowledge and study
owner: mementos
sources: [packages/study/src/fsrs.ts, packages/study/src/session.ts, packages/domain/src/study.ts]
verified: 0000000
status: current
---
```mermaid
flowchart LR
  Note -->|source link| Card[flashcards]
  Agent[Agent token] -->|forced draft| Card
  Card -->|approve| Active[state active]
  Active --> Session[study_sessions: 7 modes]
  Session -->|rating 1..4| FSRS[ts-fsrs scheduling]
  FSRS --> Logs[review_logs] --> XP[xp_events recall]
```
Drafts never enter sessions and cannot be rated (409). Agent-created cards always start as drafts. Progress by topic uses review records, never time spent.

Notebook completion (`POST /notebooks/:id/complete`) records `completed_at` and awards +10 Knowledge XP idempotently. Flashcards from agent tokens always start as drafts.

Cornell notes: the editor detects `## Cue`/`## Notes` sections and offers a Recall mode that hides answers per cue (`apps/web/src/editor-helpers.ts` parser + `CornellRecall`), revealing each answer on demand while keeping the Summary visible.
