---
title: Glossary
owner: mementos
sources: [PRD.md]
verified: 0000000
status: current
---
| Term | Definition |
|---|---|
| Note | Stable Markdown document (`notes` table, `packages/domain/src/notes.ts`). Canonical written content is `notes.markdown`. |
| Revision | Immutable snapshot in `note_revisions`, numbered per note; optimistic concurrency uses `expectedRevision`. |
| Capture | Titleless note created into Inbox (`POST /api/v1/notes/capture`). |
| Ticket | Structured work item linked 1:1 to an owning note (`tickets.note_id`); body stays in the note. |
| Promotion | Turning an existing note into a ticket without copying its body (`ProjectsService.promoteNote`). |
| Blocked | Independent boolean property on tickets, never a board column. |
| Notebook / Flashcard | Study hierarchy (`notebooks`) and reviewable card with FSRS scheduling state (`flashcards`). |
| XP ledger | Append-only `xp_events` table; idempotent by `idempotency_key`. |
| Skill | One of knowledge, recall, practice, craft, consistency. |
| Outbox | Browser IndexedDB queue (`apps/web/src/outbox.ts`) for offline captures, flushed on reconnect with idempotency keys. |
