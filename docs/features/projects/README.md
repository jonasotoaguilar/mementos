---
title: Projects and tickets
owner: mementos
sources: [packages/domain/src/projects.ts, packages/domain/src/integrations.ts]
verified: 0000000
status: current
---
```mermaid
stateDiagram-v2
  [*] --> backlog
  backlog --> ready
  ready --> in_progress
  in_progress --> review
  review --> done
  done --> review: GitHub reopened
  backlog --> in_progress
```
Statuses are configurable per project; `blocked` is an independent boolean shown as a hazard chip, never a column. WIP limits flag `wipExceeded` in the board view. Promotion (`promoteNote`) links the ticket to the existing note without copying its body. GitHub sync owns title/state/labels/milestone for linked issues; Mementos owns workflow status, priority, effort, blocked and private notes. Publication requires an explicit public body, blocks secrets/private paths, warns about duplicates and supports dry-run/idempotency keys.

GitHub Projects V2 sync (`POST /integrations/github/projects-v2/sync`) reads Projects V2 via GraphQL and applies GitHub-owned Status/Priority fields to linked tickets; dry-run supported.
