import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildApp } from "../src/app.js";

type App = Awaited<ReturnType<typeof buildApp>>;

async function login(app: App["app"]) {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/bootstrap",
    payload: { username: "owner", password: "correct horse battery" },
  });
  expect(res.statusCode).toBe(200);
  const cookie = res.headers["set-cookie"] as string;
  const sessionCookie = cookie.split(";")[0]!;
  const info = res.json() as { csrfToken: string };
  return { cookie: sessionCookie, csrf: info.csrfToken };
}

describe("Mementos API", () => {
  let dir: string;
  let built: App;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "mementos-test-"));
    built = await buildApp({
      dbPath: join(dir, "test.db"),
      uploadsDir: join(dir, "uploads"),
      logger: false,
    });
  });

  afterEach(async () => {
    await built.app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("bootstraps, enforces CSRF and serves health", async () => {
    const { app } = built;
    const health = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json().status).toBe("ok");

    const unauthorized = await app.inject({
      method: "POST",
      url: "/api/v1/notes",
      payload: { markdown: "x" },
    });
    expect(unauthorized.statusCode).toBe(401);

    const { cookie, csrf } = await login(app);
    const noCsrf = await app.inject({
      method: "POST",
      url: "/api/v1/notes",
      headers: { cookie },
      payload: { markdown: "x" },
    });
    expect(noCsrf.statusCode).toBe(403);
    expect(noCsrf.json().error.code).toBe("forbidden");

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/notes",
      headers: { cookie, "x-csrf-token": csrf },
      payload: { markdown: "  hello **mementos**" },
    });
    expect(created.statusCode).toBe(200);
    expect(created.json().title).toBe("hello **mementos**");
  });

  it("capture, revisions, conflict, search, export and idempotency", async () => {
    const { app } = built;
    const { cookie, csrf } = await login(app);
    const h = { cookie, "x-csrf-token": csrf };
    const captured = await app.inject({
      method: "POST",
      url: "/api/v1/notes/capture",
      headers: h,
      payload: {
        markdown: "# Alpha note\n\nContent about semantic diff",
        idempotencyKey: "capture-key-0001",
      },
    });
    expect(captured.statusCode).toBe(200);
    const note = captured.json();
    expect(note.revision).toBe(1);
    // Idempotent retry creates nothing new.
    const retry = await app.inject({
      method: "POST",
      url: "/api/v1/notes/capture",
      headers: h,
      payload: {
        markdown: "# Alpha note\n\nContent about semantic diff",
        idempotencyKey: "capture-key-0001",
      },
    });
    expect(retry.json().id).toBe(note.id);
    expect(
      (await app.inject({ method: "GET", url: "/api/v1/notes", headers: { cookie } })).json().items,
    ).toHaveLength(1);

    const updated = await app.inject({
      method: "PATCH",
      url: `/api/v1/notes/${note.id}`,
      headers: h,
      payload: { expectedRevision: 1, markdown: "# Alpha note\n\nUpdated semantic diff body" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().revision).toBe(2);

    const stale = await app.inject({
      method: "PATCH",
      url: `/api/v1/notes/${note.id}`,
      headers: h,
      payload: { expectedRevision: 1, markdown: "stale overwrite" },
    });
    expect(stale.statusCode).toBe(409);
    expect(stale.json().error.code).toBe("revision_conflict");
    expect(stale.json().error.current.revision).toBe(2);
    expect(stale.json().error.current.markdown).toContain("Updated");

    const search = await app.inject({
      method: "GET",
      url: "/api/v1/search?q=semantic",
      headers: { cookie },
    });
    expect(search.statusCode).toBe(200);
    expect(search.json().items.length).toBeGreaterThan(0);
    expect(search.json().items[0].noteId).toBe(note.id);

    const revisions = await app.inject({
      method: "GET",
      url: `/api/v1/notes/${note.id}/revisions`,
      headers: { cookie },
    });
    expect(revisions.json().items.length).toBe(2);
    const first = revisions.json().items.find((r: { revision: number }) => r.revision === 1);
    const restored = await app.inject({
      method: "POST",
      url: `/api/v1/notes/${note.id}/revisions/${first.id}/restore`,
      headers: h,
      payload: { expectedRevision: 2 },
    });
    expect(restored.statusCode).toBe(200);
    expect(restored.json().revision).toBe(3);
    expect(restored.json().markdown).toContain("Content about semantic diff");

    const exported = await app.inject({
      method: "GET",
      url: `/api/v1/notes/${note.id}/export`,
      headers: { cookie },
    });
    expect(exported.json().markdown).toBe(restored.json().markdown);

    const rejectDelete = await app.inject({
      method: "DELETE",
      url: `/api/v1/notes/${note.id}`,
      headers: h,
    });
    expect(rejectDelete.statusCode).toBe(428);
    const del = await app.inject({
      method: "DELETE",
      url: `/api/v1/notes/${note.id}?confirm=true`,
      headers: h,
    });
    expect(del.statusCode).toBe(200);
    const afterDelete = await app.inject({
      method: "GET",
      url: "/api/v1/search?q=semantic",
      headers: { cookie },
    });
    expect(afterDelete.json().items).toHaveLength(0);
  });

  it("templates, collections, attachments and workspace export/import", async () => {
    const { app } = built;
    const { cookie, csrf } = await login(app);
    const h = { cookie, "x-csrf-token": csrf };
    const templates = await app.inject({
      method: "GET",
      url: "/api/v1/templates",
      headers: { cookie },
    });
    expect(templates.statusCode).toBe(200);
    expect(templates.json().length).toBeGreaterThanOrEqual(20);
    const adr = templates.json().find((t: { slug: string }) => t.slug === "adr");
    const missing = await app.inject({
      method: "POST",
      url: "/api/v1/notes/from-template",
      headers: h,
      payload: { templateId: adr.id, values: {} },
    });
    expect(missing.statusCode).toBe(422);
    const fromTemplate = await app.inject({
      method: "POST",
      url: "/api/v1/notes/from-template",
      headers: h,
      payload: {
        templateId: adr.id,
        title: "Use SQLite",
        values: {
          title: "Use SQLite",
          status: "accepted",
          context: "Need local storage",
          decision: "Adopt SQLite",
        },
      },
    });
    expect(fromTemplate.statusCode).toBe(200);
    expect(fromTemplate.json().markdown).toContain("Adopt SQLite");

    const collection = await app.inject({
      method: "POST",
      url: "/api/v1/collections",
      headers: h,
      payload: { name: "Engineering" },
    });
    expect(collection.statusCode).toBe(200);
    const note = (
      await app.inject({
        method: "POST",
        url: "/api/v1/notes",
        headers: h,
        payload: { markdown: "# Attach [link](x) sibling [[Use SQLite]], secret omega" },
      })
    ).json();
    const backlinks = await app.inject({
      method: "GET",
      url: `/api/v1/notes/${fromTemplate.json().id}/backlinks`,
      headers: { cookie },
    });
    expect(backlinks.json().items.length).toBe(1);

    // multipart upload (md text)
    const boundary = "----mementosboundary";
    const body = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="note.md"\r\nContent-Type: text/markdown\r\n\r\nattachment zebra text\r\n--${boundary}--\r\n`;
    const uploaded = await app.inject({
      method: "POST",
      url: `/api/v1/notes/${note.id}/attachments`,
      headers: { ...h, "content-type": `multipart/form-data; boundary=${boundary}` },
      payload: body,
    });
    expect(uploaded.statusCode).toBe(200);
    expect(uploaded.json().textExtracted).toBe(true);
    const attachSearch = await app.inject({
      method: "GET",
      url: "/api/v1/search?q=zebra",
      headers: { cookie },
    });
    expect(attachSearch.json().items[0].noteId).toBe(note.id);

    const evilBoundary = "----evil";
    const evilBody = `--${evilBoundary}\r\nContent-Disposition: form-data; name="file"; filename="escape.exe"\r\nContent-Type: application/octet-stream\r\n\r\nevil\r\n--${evilBoundary}--\r\n`;
    const evil = await app.inject({
      method: "POST",
      url: `/api/v1/notes/${note.id}/attachments`,
      headers: { ...h, "content-type": `multipart/form-data; boundary=${evilBoundary}` },
      payload: evilBody,
    });
    expect(evil.statusCode).toBe(415);

    const exported = await app.inject({
      method: "GET",
      url: "/api/v1/export",
      headers: { cookie },
    });
    expect(exported.statusCode).toBe(200);
    expect(exported.json().notes.length).toBeGreaterThanOrEqual(2);
    expect(exported.json().attachments[0].contentBase64.length).toBeGreaterThan(0);

    // restore into a fresh server
    const otherDir = mkdtempSync(join(tmpdir(), "mementos-import-"));
    const other = await buildApp({
      dbPath: join(otherDir, "other.db"),
      uploadsDir: join(otherDir, "uploads"),
      logger: false,
    });
    try {
      const otherSession = await login(other.app);
      const imported = await other.app.inject({
        method: "POST",
        url: "/api/v1/import",
        headers: { cookie: otherSession.cookie, "x-csrf-token": otherSession.csrf },
        payload: { bundle: exported.json(), mode: "merge" },
      });
      expect(imported.statusCode).toBe(200);
      const found = await other.app.inject({
        method: "GET",
        url: "/api/v1/search?q=sibling",
        headers: { cookie: otherSession.cookie },
      });
      expect(found.json().items.length).toBeGreaterThan(0);
    } finally {
      await other.app.close();
      rmSync(otherDir, { recursive: true, force: true });
    }
  });

  it("projects, promotion, ticket Done XP exactly once, progression and challenges", async () => {
    const { app } = built;
    const { cookie, csrf } = await login(app);
    const h = { cookie, "x-csrf-token": csrf };
    const project = (
      await app.inject({
        method: "POST",
        url: "/api/v1/projects",
        headers: h,
        payload: { name: "Mementos", key: "MEM" },
      })
    ).json();
    expect(project.statuses.map((s: { key: string }) => s.key)).toContain("in_progress");
    const note = (
      await app.inject({
        method: "POST",
        url: "/api/v1/notes",
        headers: h,
        payload: { title: "Build sync", markdown: "# Build sync\n\nprivate body detail" },
      })
    ).json();
    const promoted = await app.inject({
      method: "POST",
      url: `/api/v1/notes/${note.id}/promote`,
      headers: h,
      payload: { projectId: project.id, kind: "feature", expectedRevision: note.revision },
    });
    expect(promoted.statusCode).toBe(200);
    const ticket = promoted.json();
    expect(ticket.noteId).toBe(note.id);
    expect(
      (
        await app.inject({ method: "GET", url: `/api/v1/notes/${note.id}`, headers: { cookie } })
      ).json().markdown,
    ).toContain("private body detail");

    const blocked = await app.inject({
      method: "PATCH",
      url: `/api/v1/tickets/${ticket.id}`,
      headers: h,
      payload: { expectedRevision: 1, blocked: true, blockedReason: "waiting", status: "ready" },
    });
    expect(blocked.json().blocked).toBe(true);
    expect(blocked.json().status).toBe("ready");
    const board = await app.inject({
      method: "GET",
      url: `/api/v1/projects/${project.id}/board`,
      headers: { cookie },
    });
    expect(board.json().blocked).toHaveLength(1);
    expect(
      board.json().columns.find((c: { key: string }) => c.key === "ready").tickets,
    ).toHaveLength(1);

    const done = await app.inject({
      method: "PATCH",
      url: `/api/v1/tickets/${ticket.id}`,
      headers: h,
      payload: { expectedRevision: 2, status: "done", effort: "L" },
    });
    expect(done.statusCode).toBe(200);
    await app.inject({
      method: "PATCH",
      url: `/api/v1/tickets/${ticket.id}`,
      headers: h,
      payload: { expectedRevision: 3, status: "done" },
    });
    const ledger = await app.inject({
      method: "GET",
      url: "/api/v1/progression/ledger",
      headers: { cookie },
    });
    const craftEvents = ledger
      .json()
      .items.filter((e: { reason: string }) => e.reason === "ticket_done");
    expect(craftEvents).toHaveLength(1);
    expect(craftEvents[0].amount).toBe(50);

    const summary = await app.inject({
      method: "GET",
      url: "/api/v1/progression",
      headers: { cookie },
    });
    expect(summary.json().level.totalXp).toBeGreaterThanOrEqual(50);
    expect(summary.json().level.xpIntoLevel).toBeGreaterThanOrEqual(50);
    expect(summary.json().skills).toHaveLength(5);
    expect(
      summary.json().achievements.find((a: { key: string }) => a.key === "first-ship").unlockedAt,
    ).not.toBeNull();

    const challenge = await app.inject({
      method: "POST",
      url: "/api/v1/challenges",
      headers: h,
      payload: { title: "Ship 1", goalType: "tickets_shipped", target: 1, window: "week" },
    });
    expect(challenge.statusCode).toBe(200);
    const dismissed = await app.inject({
      method: "PATCH",
      url: `/api/v1/challenges/${challenge.json().id}`,
      headers: h,
      payload: { action: "dismiss" },
    });
    expect(dismissed.json().status).toBe("dismissed");

    // disable switch hides progression awards (ledger unchanged)
    await app.inject({
      method: "PATCH",
      url: "/api/v1/profile",
      headers: h,
      payload: { progressionEnabled: false },
    });
    const profile = await app.inject({
      method: "PATCH",
      url: "/api/v1/profile",
      headers: h,
      payload: { displayName: "Alex", birthday: "1996-04-02" },
    });
    expect(profile.json().displayName).toBe("Alex");
    expect(
      (await app.inject({ method: "GET", url: "/api/v1/progression", headers: { cookie } })).json()
        .enabled,
    ).toBe(false);
  });

  it("study: agent drafts, review gating, FSRS scheduling, sessions and recall XP", async () => {
    const { app } = built;
    const { cookie, csrf } = await login(app);
    const h = { cookie, "x-csrf-token": csrf };
    const token = (
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/tokens",
        headers: h,
        payload: { name: "agent", scopes: ["read", "write"] },
      })
    ).json();
    const agentH = { authorization: `Bearer ${token.token}` };

    const draft = await app.inject({
      method: "POST",
      url: "/api/v1/cards",
      headers: agentH,
      payload: { front: "Q1", back: "A1", noteId: null, source: "agent" },
    });
    expect(draft.statusCode).toBe(200);
    expect(draft.json().state).toBe("draft");
    const tooEarly = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${draft.json().id}/reviews`,
      headers: h,
      payload: { rating: 3 },
    });
    expect(tooEarly.statusCode).toBe(409);

    const approved = await app.inject({
      method: "PATCH",
      url: `/api/v1/cards/${draft.json().id}`,
      headers: h,
      payload: { expectedRevision: 1, state: "active" },
    });
    expect(approved.json().state).toBe("active");
    const reviewed = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${draft.json().id}/reviews`,
      headers: h,
      payload: { rating: 3, idempotencyKey: "review-key-0001" },
    });
    expect(reviewed.statusCode).toBe(200);
    expect(reviewed.json().log.rating).toBe(3);
    expect(reviewed.json().card.fsrs.reps).toBe(1);
    const replay = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${draft.json().id}/reviews`,
      headers: h,
      payload: { rating: 3, idempotencyKey: "review-key-0001" },
    });
    expect(replay.json().log.id).toBe(reviewed.json().log.id);
    const recallXp = (
      await app.inject({ method: "GET", url: "/api/v1/progression/ledger", headers: { cookie } })
    )
      .json()
      .items.filter((e: { skill: string }) => e.skill === "recall");
    expect(recallXp).toHaveLength(1);
    expect(recallXp[0].amount).toBe(8);

    await app.inject({
      method: "POST",
      url: "/api/v1/cards",
      headers: h,
      payload: { front: "Q2", back: "A2", state: "active" },
    });
    const session = await app.inject({
      method: "POST",
      url: "/api/v1/sessions",
      headers: h,
      payload: { mode: "review" },
    });
    expect(session.statusCode).toBe(200);
    const items = session.json().items;
    expect(items.length).toBeGreaterThan(0);
    const completed = await app.inject({
      method: "POST",
      url: `/api/v1/sessions/${session.json().id}/complete`,
      headers: h,
      payload: { answers: [{ cardId: items[0].cardId, rating: 4, revealed: true }] },
    });
    expect(completed.statusCode).toBe(200);
    expect(completed.json().session.status).toBe("completed");
    expect(completed.json().xpAwarded).toBeGreaterThan(0);
    const progress = await app.inject({
      method: "GET",
      url: "/api/v1/study/progress",
      headers: { cookie },
    });
    expect(progress.json().totals.cards).toBe(2);
    const notebooks = await app.inject({
      method: "POST",
      url: "/api/v1/notebooks",
      headers: h,
      payload: { title: "Algorithms" },
    });
    expect(notebooks.statusCode).toBe(200);
  });

  it("planning: tasks, Today and Calendar aggregation with recurrence", async () => {
    const { app } = built;
    const { cookie, csrf } = await login(app);
    const h = { cookie, "x-csrf-token": csrf };
    const day = new Date().toISOString().slice(0, 10);
    const task = await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: h,
      payload: { title: "Review PR", dueDate: day, dueTime: "09:30", syncToCalendar: true },
    });
    expect(task.statusCode).toBe(200);
    const done = await app.inject({
      method: "PATCH",
      url: `/api/v1/tasks/${task.json().id}`,
      headers: h,
      payload: { expectedRevision: 1, done: true },
    });
    expect(done.json().done).toBe(true);
    const xp = (
      await app.inject({ method: "GET", url: "/api/v1/progression/ledger", headers: { cookie } })
    )
      .json()
      .items.filter((e: { reason: string }) => e.reason === "task_completed");
    expect(xp).toHaveLength(1);

    const event = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: h,
      payload: {
        title: "Standup",
        start: `${day}T10:00:00.000Z`,
        recurrence: { freq: "daily", interval: 2 },
      },
    });
    expect(event.statusCode).toBe(200);
    const from = day;
    const to = new Date(new Date(`${day}T00:00:00Z`).getTime() + 6 * 86400000)
      .toISOString()
      .slice(0, 10);
    const calendar = await app.inject({
      method: "GET",
      url: `/api/v1/calendar?from=${from}&to=${to}`,
      headers: { cookie },
    });
    expect(calendar.statusCode).toBe(200);
    const eventDays = calendar
      .json()
      .days.filter((d: { items: { type: string; title: string }[] }) =>
        d.items.some((i) => i.type === "event" && i.title === "Standup"),
      );
    expect(eventDays.map((d: { date: string }) => d.date)).toEqual([
      from,
      new Date(new Date(`${from}T00:00:00Z`).getTime() + 2 * 86400000).toISOString().slice(0, 10),
      new Date(new Date(`${from}T00:00:00Z`).getTime() + 4 * 86400000).toISOString().slice(0, 10),
      new Date(new Date(`${from}T00:00:00Z`).getTime() + 6 * 86400000).toISOString().slice(0, 10),
    ]);
    const today = await app.inject({ method: "GET", url: "/api/v1/today", headers: { cookie } });
    expect(today.statusCode).toBe(200);
    expect(Array.isArray(today.json().tasks)).toBe(true);
  });

  it("github publish safety and google calendar sync with mocked fetch", async () => {
    let ghCalls: { method: string; url: string; body?: string }[] = [];
    const googleResponses: unknown[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.startsWith("https://api.github.com")) {
        ghCalls.push({ method, url, body: init?.body as string | undefined });
        if (method === "POST" && url.endsWith("/issues")) {
          return new Response(
            JSON.stringify({
              number: 7,
              html_url: "https://github.com/me/demo/issues/7",
              state: "open",
            }),
            { status: 201, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ message: "not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.startsWith("https://www.googleapis.com")) {
        const next = googleResponses.shift();
        return new Response(JSON.stringify(next), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", { status: 200 });
    };
    const local = await buildApp({
      dbPath: join(dir, "integrations.db"),
      uploadsDir: join(dir, "uploads-int"),
      logger: false,
      fetchImpl: mockFetch,
      config: { githubToken: "test-token" },
    });
    try {
      const { cookie, csrf } = await login(local.app);
      const h = { cookie, "x-csrf-token": csrf };
      const project = (
        await local.app.inject({
          method: "POST",
          url: "/api/v1/projects",
          headers: h,
          payload: { name: "Demo", key: "DEMO", githubRepo: "me/demo" },
        })
      ).json();
      const ticket = (
        await local.app.inject({
          method: "POST",
          url: "/api/v1/tickets",
          headers: h,
          payload: { projectId: project.id, title: "Publish feature" },
        })
      ).json();
      const note = (
        await local.app.inject({
          method: "GET",
          url: `/api/v1/notes/${ticket.noteId}`,
          headers: { cookie },
        })
      ).json();
      await local.app.inject({
        method: "PATCH",
        url: `/api/v1/notes/${note.id}`,
        headers: h,
        payload: { expectedRevision: note.revision, markdown: "secret private notes body" },
      });

      const blockedPreview = await local.app.inject({
        method: "POST",
        url: `/api/v1/tickets/${ticket.id}/publish/preview`,
        headers: h,
        payload: { title: "Publish feature", body: "token ghp_1234567890abcdefghij1234567890abcd" },
      });
      expect(blockedPreview.json().ok).toBe(false);
      const blockedPublish = await local.app.inject({
        method: "POST",
        url: `/api/v1/tickets/${ticket.id}/publish`,
        headers: h,
        payload: {
          expectedRevision: 1,
          body: "token ghp_1234567890abcdefghij1234567890abcd",
          confirm: true,
        },
      });
      expect(blockedPublish.statusCode).toBe(422);
      expect(ghCalls).toHaveLength(0);

      const noBody = await local.app.inject({
        method: "POST",
        url: `/api/v1/tickets/${ticket.id}/publish`,
        headers: h,
        payload: { expectedRevision: 1, confirm: true },
      });
      expect(noBody.statusCode).toBe(422);

      const dry = await local.app.inject({
        method: "POST",
        url: `/api/v1/tickets/${ticket.id}/publish`,
        headers: h,
        payload: { expectedRevision: 1, body: "Public summary only", dryRun: true },
      });
      expect(dry.statusCode).toBe(200);
      expect(dry.json().dryRun).toBe(true);
      expect(ghCalls).toHaveLength(0);

      const published = await local.app.inject({
        method: "POST",
        url: `/api/v1/tickets/${ticket.id}/publish`,
        headers: h,
        payload: {
          expectedRevision: 1,
          body: "Public summary only",
          confirm: true,
          idempotencyKey: "publish-key-0001",
        },
      });
      expect(published.statusCode).toBe(200);
      expect(published.json().github.number).toBe(7);
      expect(ghCalls).toHaveLength(1);
      expect(ghCalls[0]!.body).not.toContain("secret private notes body");
      const replay = await local.app.inject({
        method: "POST",
        url: `/api/v1/tickets/${ticket.id}/publish`,
        headers: h,
        payload: {
          expectedRevision: 1,
          body: "Public summary only",
          confirm: true,
          idempotencyKey: "publish-key-0001",
        },
      });
      expect(replay.statusCode).toBe(200);
      expect(ghCalls).toHaveLength(1);

      await local.app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/connect",
        headers: h,
        payload: { calendarId: "primary", accessToken: "test-access-token" },
      });
      googleResponses.push({
        items: [
          {
            id: "evt-1",
            status: "confirmed",
            summary: "Dentist",
            start: { dateTime: "2026-12-31T15:00:00Z" },
            end: { dateTime: "2026-12-31T16:00:00Z" },
            updated: "2026-12-30T10:00:00Z",
          },
        ],
        nextSyncToken: "tok-1",
      });
      const sync1 = await local.app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/sync",
        headers: h,
        payload: {},
      });
      expect(sync1.statusCode).toBe(200);
      expect(sync1.json().imported).toBe(1);
      expect(sync1.json().status.syncToken).toBe("tok-1");
      googleResponses.push({
        items: [{ id: "evt-1", status: "cancelled" }],
        nextSyncToken: "tok-2",
      });
      const sync2 = await local.app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/sync",
        headers: h,
        payload: {},
      });
      expect(sync2.json().removed).toBe(1);
    } finally {
      await local.app.close();
    }
  });

  it("agent token scopes are enforced and audited", async () => {
    const { app } = built;
    const { cookie, csrf } = await login(app);
    const h = { cookie, "x-csrf-token": csrf };
    const readToken = (
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/tokens",
        headers: h,
        payload: { name: "reader", scopes: ["read"] },
      })
    ).json();
    const writeDenied = await app.inject({
      method: "POST",
      url: "/api/v1/notes",
      headers: { authorization: `Bearer ${readToken.token}` },
      payload: { markdown: "nope" },
    });
    expect(writeDenied.statusCode).toBe(403);
    const readOk = await app.inject({
      method: "GET",
      url: "/api/v1/notes",
      headers: { authorization: `Bearer ${readToken.token}` },
    });
    expect(readOk.statusCode).toBe(200);
    const audit = await app.inject({ method: "GET", url: "/api/v1/audit", headers: { cookie } });
    expect(
      audit
        .json()
        .items.some(
          (e: { actor: string; outcome: string }) => e.actor === "reader" && e.outcome === "denied",
        ),
    ).toBe(true);
    const verifyMe = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${readToken.token}` },
    });
    expect(verifyMe.json().authMode).toBe("agent_token");
  });
});
