---
title: Personal planning
owner: mementos
sources: [packages/domain/src/planning.ts, packages/domain/src/integrations.ts]
verified: 0000000
status: current
---
Tasks (due date/time, reminders, recurrence, syncToCalendar), local events with recurrence, and aggregations: `GET /today` (tasks, reminders, today's events, due review count, recent notes) and `GET /calendar` (events expanded by recurrence, tasks, ticket deadlines, due study marker). Google Calendar sync is outbound polling; `410` expired sync token clears it and does a full resync, `401` marks `needs_reauth`; jobs retry with exponential backoff (`jobs` table).

Completing a task with a recurrence rule spawns the next occurrence (`PlanningService.spawnNextOccurrence`) with the same title/tags/project and advanced due date; task completion awards Craft XP once.
