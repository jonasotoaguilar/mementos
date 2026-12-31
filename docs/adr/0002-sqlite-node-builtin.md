---
title: 0002 SQLite via node:sqlite with SQL migrations
owner: mementos
sources: [packages/domain/src/db.ts, packages/domain/src/schema.ts]
verified: 0000000
status: accepted
---
## Context
PRD selects SQLite, Drizzle ORM and lists `node:sqlite` as preferred driver. FTS5 and transactional writes are required.

## Decision
Use Node 22 built-in `node:sqlite` (`DatabaseSync`) with explicit SQL migrations (`MIGRATIONS` in `schema.ts`), WAL, foreign keys, `tx()` savepoint-aware transactions and FTS5 (`notes_fts`) maintained by domain services.

## Alternatives considered
- Drizzle + better-sqlite3: adds native build and codegen surface for no MVP benefit; direct SQL is required for FTS5 anyway.
- libSQL/Turso: research candidates (PRD §9.5), not validated yet.

## Consequences
Good: zero native build, deterministic tests on `:memory:`. Bad: schema typing is manual; switching to a research candidate requires re-validating SQL.
