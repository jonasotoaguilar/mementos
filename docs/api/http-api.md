---
title: HTTP API hTTP/API v1
owner: mementos
sources: [apps/server/src/app.ts, packages/contracts/src/**]
verified: 0000000
status: current
---
Base path `/api/v1`. JSON bodies validated with Zod schemas from `packages/contracts`. Errors use `{ "error": { code, message, fields?, current?, requestId } }` (see `errorEnvelopeSchema`).

## Auth
`GET /health`; `POST /auth/bootstrap`; `POST /auth/login`; `POST /auth/logout`; `GET /auth/me`; `GET|POST /auth/tokens`; `DELETE /auth/tokens/:id`; `GET /audit`.
Session: cookie `mementos_session` + `x-csrf-token` on mutations. Agent: `Authorization: Bearer mmt_...` with scopes `read` (GET), `write` (mutations), `publish` (publish + GitHub import/sync).

## Resources
- Notes: `POST /notes/:id/knowledge-milestone` (verified source / guide complete XP, idempotent), `POST /notes`, `POST /notes/capture`, `GET /notes`, `GET|PATCH /notes/:id`, `POST /notes/:id/archive|trash|restore`, `DELETE /notes/:id?confirm=true`, `GET /notes/:id/revisions`, `POST /notes/:id/revisions/:revisionId/restore`, `GET /notes/:id/export`, `GET /notes/:id/backlinks`, `GET|POST /notes/:id/attachments`, `POST /notes/import-markdown`, `POST /notes/:id/promote`, `POST /notes/from-template`.
- Collections/tags/templates: `GET|POST /collections`, `PATCH|DELETE /collections/:id`, `GET /tags`, `GET|POST /templates`, `GET|PATCH|DELETE /templates/:id`, `GET /templates/:id/export`, `POST /templates/import`.
- Attachments: `GET /attachments/:id`, `GET /attachments/:id/file`, `GET /attachments/:id/text`, `DELETE /attachments/:id`. Multipart field `file`, 25MB limit, extension allowlist.
- Search: `GET /search?q=...&projectId&collectionId&templateId&tag&state&section&expandRelations&limit&cursor`, `POST /search/rebuild`.
- Workspace: `GET /export`, `POST /import`, `POST /admin/backup` (session only).
- Projects/tickets: `GET|POST /projects`, `GET|PATCH /projects/:id`, `POST /projects/:id/archive`, `GET /projects/:id/board|activity|tickets`, `POST|GET /tickets`, `GET|PATCH /tickets/:id`, `POST /tickets/:id/publish/preview`, `POST /tickets/:id/publish` (publish scope).
- Integrations/jobs: `POST /integrations/github/import|sync`, `POST /integrations/github/projects-v2/sync` (GraphQL Projects V2), `GET /integrations/google-calendar/oauth/url`, `POST /integrations/google-calendar/oauth/exchange` (PKCE loopback), `GET /integrations/github/templates`, `POST /integrations/google-calendar/connect|sync`, `GET /integrations/google-calendar/connection`, `GET /jobs`, `POST /jobs/run`. The server scheduler (`MEMENTOS_SYNC_INTERVAL_MS`, default 15 min, 0 disables) runs `syncTick()` + pending jobs for outbound polling.
- Progression: `GET|PATCH /profile`, `GET /progression`, `GET /progression/ledger`, `GET /achievements`, `GET|POST /challenges`, `PATCH /challenges/:id`.
- Study: `POST /notebooks/:id/complete` (guide complete → Knowledge XP once), `GET|POST /notebooks`, `PATCH|DELETE /notebooks/:id`, `GET|POST /cards`, `PATCH /cards/:id`, `POST /cards/:id/reviews`, `POST|GET /sessions`, `GET /sessions/:id`, `POST /sessions/:id/complete`, `GET /study/progress`.
- Planning: `GET|POST /tasks`, `PATCH|DELETE /tasks/:id`, `GET|POST /events`, `PATCH|DELETE /events/:id`, `POST /events/:id/google-push` (authorized outbound creation/update; local events stay `source='local'` with `googleEventId`/`googleSyncedAt`; dry-run supported), `GET /today`, `GET /calendar?from=YYYY-MM-DD&to=YYYY-MM-DD`.
