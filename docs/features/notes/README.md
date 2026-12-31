---
title: Notes and capture
owner: mementos
sources: [packages/domain/src/notes.ts, packages/domain/src/search.ts, packages/markdown/src/index.ts]
verified: 0000000
status: current
---
```mermaid
flowchart LR
  Capture[POST /notes/capture] --> Notes[NotesService]
  Notes --> DB[(notes + note_revisions + note_links)]
  Notes --> FTS[(notes_fts)]
  Notes --> Markdown[extractExcerpt / extractInternalLinks]
  Search[GET /search] --> FTS
  Edit[PATCH /notes/:id] -->|expectedRevision| Notes
```
States: `active → archived | trash → active` (restore); permanent delete requires `confirm=true` (428 otherwise). Every save appends a `note_revisions` row; restoring an old revision creates a new revision preserving later history. Attachments are validated, hashed and text-indexed (`packages/domain/src/attachments.ts`). Fenced code can be opted into interactive cells; see [cells](../cells/README.md).

Editor extras: section folding toggles on preview h2/h3 headings (`computeFoldRanges`), source/split/preview/reading modes, Mermaid client rendering, KaTeX, and custom template editing from the Templates view.
