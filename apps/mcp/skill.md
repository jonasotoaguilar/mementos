---
name: mementos
description: Use the Mementos MCP server to capture, retrieve, organize and update the user's private Markdown workspace.
---

# Mementos MCP skill

Mementos is a private, Markdown-first personal workspace. The MCP server exposes these tools:

- `search` — multi-query retrieval across notes (`queries` up to 5, `limit`, `fields`, `projectId`). Read scope.
- `read` — read up to 20 notes by id (`ids`, optional `section`, `fields`). Read scope.
- `create` — create a `note`, `ticket`, `task` or `card` (`type`, `payload`, optional `idempotencyKey`). Write scope. Cards you create stay `draft` until a human reviews them.
- `update` — update a note, ticket, task or card with `expectedRevision` (optimistic concurrency; a 409 revision_conflict means re-read first). Write scope.
- `archive` — `archive`, `trash` or `restore` a note. Write scope.
- `project` — `list`, `board`, `create`, `promote` (note → ticket, keeps the note), `list_tickets`, `update_ticket`. Write scope for mutations.
- `study` — `due`, `progress`, `create_card`, `review`, `start_session`, `complete_session`. Write scope for mutations; ratings are 1 Again, 2 Hard, 3 Good, 4 Easy.
- `calendar` — `today`, `range`, `list_events`, `list_tasks`, `create_event`, `create_task`. Write scope for mutations.
- `github` — `templates`, `preview` (read scope), `import`, `sync`, `publish` (publish scope). Publishing requires `expectedRevision`, an explicit public `body` (private note content is never sent automatically), `confirm: true`, and supports `dryRun`.

Rules:

- Never claim XP or progress on the user's behalf; progression is minted only by canonical events (reviews, ticket Done, completed tasks).
- Search before creating to avoid duplicates; pass `idempotencyKey` on retries.
- Use `update` only after `read` returns the current revision.
- Trash/archive instead of deleting; permanent delete is a user decision outside MCP.
- External publication is a user decision: preview first, report warnings, and only publish when the user explicitly approves the selected body.
