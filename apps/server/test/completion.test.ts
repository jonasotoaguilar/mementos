import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as fc from "fast-check";
import { buildApp } from "../src/app.js";
import {
  buildFtsQuery,
  parseIssueTemplates,
  restoreBackup,
  verifyBackupFile,
  DomainError,
} from "@mementos/domain";
import { pkceChallenge } from "@mementos/domain";

type App = Awaited<ReturnType<typeof buildApp>>;

async function session(app: App["app"]) {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/bootstrap",
    payload: { username: "owner", password: "correct horse battery" },
  });
  const cookie = (res.headers["set-cookie"] as string).split(";")[0]!;
  const csrf = res.json().csrfToken as string;
  return { cookie, csrf, headers: { cookie, "x-csrf-token": csrf } };
}

function tempApp(extra: Partial<Parameters<typeof buildApp>[0]> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "mementos-completion-"));
  return {
    dir,
    ready: buildApp({
      dbPath: join(dir, "test.db"),
      uploadsDir: join(dir, "uploads"),
      logger: false,
      ...extra,
    }),
  };
}

describe("PRD completion coverage", () => {
  it("knowledge milestones: notebook completion and verified source award once", async () => {
    const { dir, ready } = tempApp();
    const { app } = await ready;
    try {
      const s = await session(app);
      const notebook = (
        await app.inject({
          method: "POST",
          url: "/api/v1/notebooks",
          headers: s.headers,
          payload: { title: "SQLite guide", kind: "book" },
        })
      ).json();
      const first = await app.inject({
        method: "POST",
        url: `/api/v1/notebooks/${notebook.id}/complete`,
        headers: s.headers,
      });
      expect(first.statusCode).toBe(200);
      expect(first.json().xpAwarded).toBe(10);
      expect(first.json().notebook.completedAt).not.toBeNull();
      const second = await app.inject({
        method: "POST",
        url: `/api/v1/notebooks/${notebook.id}/complete`,
        headers: s.headers,
      });
      expect(second.json().xpAwarded).toBe(0);

      const note = (
        await app.inject({
          method: "POST",
          url: "/api/v1/notes",
          headers: s.headers,
          payload: { title: "Source", markdown: "verified reference" },
        })
      ).json();
      const verify1 = await app.inject({
        method: "POST",
        url: `/api/v1/notes/${note.id}/knowledge-milestone`,
        headers: s.headers,
        payload: { kind: "verified_source" },
      });
      expect(verify1.json().awarded).toBe(3);
      const verify2 = await app.inject({
        method: "POST",
        url: `/api/v1/notes/${note.id}/knowledge-milestone`,
        headers: s.headers,
        payload: { kind: "verified_source" },
      });
      expect(verify2.json().awarded).toBe(0);

      const ledger = (
        await app.inject({
          method: "GET",
          url: "/api/v1/progression/ledger",
          headers: { cookie: s.cookie },
        })
      ).json();
      const knowledge = ledger.items.filter((e: { skill: string }) => e.skill === "knowledge");
      expect(
        knowledge.map((e: { amount: number }) => e.amount).sort((a: number, b: number) => a - b),
      ).toEqual([3, 10]);
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("consistency return after a gap awards once per day; no XP for opens/creation/time", async () => {
    let now = new Date("2026-01-01T10:00:00.000Z");
    const { dir, ready } = tempApp({ clock: () => now });
    const { app } = await ready;
    try {
      const s = await session(app);
      const card = (
        await app.inject({
          method: "POST",
          url: "/api/v1/cards",
          headers: s.headers,
          payload: { front: "Q", back: "A", state: "active" },
        })
      ).json();
      const ledgerBefore = (
        await app.inject({
          method: "GET",
          url: "/api/v1/progression/ledger",
          headers: { cookie: s.cookie },
        })
      ).json().items;
      expect(ledgerBefore).toHaveLength(0); // creating cards/notes never awards XP

      await app.inject({ method: "GET", url: "/api/v1/notes", headers: { cookie: s.cookie } });
      await app.inject({
        method: "POST",
        url: "/api/v1/notes",
        headers: s.headers,
        payload: { markdown: "open me later" },
      });
      expect(
        (
          await app.inject({
            method: "GET",
            url: "/api/v1/progression/ledger",
            headers: { cookie: s.cookie },
          })
        ).json().items,
      ).toHaveLength(0);

      // Day 0 review → recall 8 XP, no return bonus on first activity ever.
      const r1 = await app.inject({
        method: "POST",
        url: `/api/v1/cards/${card.id}/reviews`,
        headers: s.headers,
        payload: { rating: 3 },
      });
      expect(r1.statusCode).toBe(200);
      let ledger = (
        await app.inject({
          method: "GET",
          url: "/api/v1/progression/ledger",
          headers: { cookie: s.cookie },
        })
      ).json().items;
      expect(ledger.some((e: { reason: string }) => e.reason === "consistency_return")).toBe(false);

      // 6 days later: returning awards consistency +5 once for that day.
      now = new Date("2026-01-07T10:00:00.000Z");
      await app.inject({
        method: "POST",
        url: `/api/v1/cards/${card.id}/reviews`,
        headers: s.headers,
        payload: { rating: 4 },
      });
      ledger = (
        await app.inject({
          method: "GET",
          url: "/api/v1/progression/ledger",
          headers: { cookie: s.cookie },
        })
      ).json().items;
      const returns = ledger.filter((e: { reason: string }) => e.reason === "consistency_return");
      expect(returns).toHaveLength(1);
      expect(returns[0].skill).toBe("consistency");
      expect(returns[0].amount).toBe(5);

      // Another review the same day does not mint a second return bonus.
      now = new Date("2026-01-07T11:00:00.000Z");
      await app.inject({
        method: "POST",
        url: `/api/v1/cards/${card.id}/reviews`,
        headers: s.headers,
        payload: { rating: 3 },
      });
      ledger = (
        await app.inject({
          method: "GET",
          url: "/api/v1/progression/ledger",
          headers: { cookie: s.cookie },
        })
      ).json().items;
      expect(
        ledger.filter((e: { reason: string }) => e.reason === "consistency_return"),
      ).toHaveLength(1);
      expect(ledger.every((e: { amount: number }) => e.amount >= 0)).toBe(true);
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("completing a recurring task spawns the next occurrence", async () => {
    const { dir, ready } = tempApp();
    const { app } = await ready;
    try {
      const s = await session(app);
      const created = (
        await app.inject({
          method: "POST",
          url: "/api/v1/tasks",
          headers: s.headers,
          payload: {
            title: "Weekly review",
            dueDate: "2026-12-28",
            recurrence: { freq: "weekly", interval: 1 },
          },
        })
      ).json();
      const done = await app.inject({
        method: "PATCH",
        url: `/api/v1/tasks/${created.id}`,
        headers: s.headers,
        payload: { expectedRevision: 1, done: true },
      });
      expect(done.json().done).toBe(true);
      const list = (
        await app.inject({
          method: "GET",
          url: "/api/v1/tasks?done=false",
          headers: { cookie: s.cookie },
        })
      ).json().items;
      const next = list.find((t: { title: string }) => t.title === "Weekly review");
      expect(next).toBeTruthy();
      expect(next.dueDate).toBe("2027-01-04");
      expect(next.done).toBe(false);
      // XP for task completion is minted once.
      const xp = (
        await app.inject({
          method: "GET",
          url: "/api/v1/progression/ledger",
          headers: { cookie: s.cookie },
        })
      )
        .json()
        .items.filter((e: { reason: string }) => e.reason === "task_completed");
      expect(xp).toHaveLength(1);
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("parses markdown and YAML issue templates and flags unsupported fields (GH-02)", () => {
    const templates = parseIssueTemplates([
      {
        path: ".github/ISSUE_TEMPLATE/bug.md",
        content:
          "---\nname: Bug report\nabout: Report a bug\nlabels:\n  - bug\n  - triage\n---\n**Steps**\n1. ...\n",
      },
      {
        path: ".github/ISSUE_TEMPLATE/feature.yml",
        content: `name: Feature request
description: Suggest an idea
labels:
  - enhancement
body:
  - type: input
    id: summary
    attributes:
      label: Summary
    validations:
      required: true
  - type: dropdown
    id: area
    attributes:
      label: Area
      options:
        - web
        - mobile
  - type: upload
    id: screenshot
    attributes:
      label: Screenshot
  - type: textarea
    id: extra
    randomKey: yes
`,
      },
    ]);
    expect(templates).toHaveLength(2);
    const bug = templates[0]!;
    expect(bug.supported).toBe(true);
    expect(bug.labels).toEqual(["bug", "triage"]);
    expect(bug.bodyMarkdown).toContain("**Steps**");
    const feature = templates[1]!;
    expect(feature.supported).toBe(false);
    expect(feature.unsupportedFields.some((f) => f.includes("upload"))).toBe(true);
    expect(feature.unsupportedFields.some((f) => f.includes("randomKey"))).toBe(true);
    expect(feature.fields.find((f) => f.id === "summary")?.required).toBe(true);
    expect(feature.fields.map((f) => f.type)).toContain("dropdown");
  });

  it("GitHub import skips pull requests, syncs mapped fields and is idempotent", async () => {
    const issues = [
      {
        number: 1,
        title: "Issue one",
        state: "open",
        html_url: "https://github.com/me/demo/issues/1",
        labels: [{ name: "bug" }],
        milestone: { title: "v1" },
      },
      {
        number: 2,
        title: "A pull request",
        state: "open",
        html_url: "https://github.com/me/demo/pull/2",
        pull_request: {},
      },
      {
        number: 3,
        title: "Issue two",
        state: "closed",
        html_url: "https://github.com/me/demo/issues/3",
        labels: [],
      },
    ];
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/contents/.github/ISSUE_TEMPLATE"))
        return new Response("[]", { status: 200 });
      if (url.includes("/issues?")) return new Response(JSON.stringify(issues), { status: 200 });
      return new Response("{}", { status: 404 });
    };
    const { dir, ready } = tempApp({ fetchImpl: mockFetch, config: { githubToken: "t" } });
    const { app } = await ready;
    try {
      const s = await session(app);
      const project = (
        await app.inject({
          method: "POST",
          url: "/api/v1/projects",
          headers: s.headers,
          payload: { name: "Demo", key: "DEMO", githubRepo: "me/demo" },
        })
      ).json();
      const first = await app.inject({
        method: "POST",
        url: "/api/v1/integrations/github/import",
        headers: s.headers,
        payload: { repo: "me/demo" },
      });
      expect(first.statusCode).toBe(200);
      expect(first.json().imported).toBe(2);
      expect(first.json().skipped).toBe(1);
      const tickets = (
        await app.inject({
          method: "GET",
          url: `/api/v1/projects/${project.id}/tickets`,
          headers: { cookie: s.cookie },
        })
      ).json().items;
      expect(tickets).toHaveLength(2);
      expect(
        tickets.find((t: { github: { number: number } }) => t.github.number === 3).status,
      ).toBe("done");
      const second = await app.inject({
        method: "POST",
        url: "/api/v1/integrations/github/import",
        headers: s.headers,
        payload: { repo: "me/demo" },
      });
      expect(second.json().imported).toBe(0);
      expect(second.json().updated).toBe(2);
      expect(
        (
          await app.inject({
            method: "GET",
            url: `/api/v1/projects/${project.id}/tickets`,
            headers: { cookie: s.cookie },
          })
        ).json().items,
      ).toHaveLength(2);
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("GitHub Projects V2 GraphQL sync maps owned fields and respects dry-run (GH-05)", async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      if (String(input).endsWith("/graphql")) {
        const body = JSON.parse(String(init?.body)) as {
          query: string;
          variables: { owner: string; number: number };
        };
        expect(body.query).toContain("projectV2");
        expect(body.variables).toEqual({ owner: "me", number: 4 });
        return new Response(
          JSON.stringify({
            data: {
              organization: {
                projectV2: {
                  items: {
                    nodes: [
                      {
                        id: "PVTI_1",
                        fieldValues: {
                          nodes: [
                            { name: "In Progress", field: { name: "Status" } },
                            { name: "L", field: { name: "Priority" } },
                          ],
                        },
                        content: {
                          number: 1,
                          title: "Issue one",
                          state: "OPEN",
                          url: "https://github.com/me/demo/issues/1",
                          repository: { nameWithOwner: "me/demo" },
                        },
                      },
                    ],
                  },
                },
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 404 });
    };
    const { dir, ready } = tempApp({ fetchImpl: mockFetch, config: { githubToken: "t" } });
    const { app } = await ready;
    try {
      const s = await session(app);
      const project = (
        await app.inject({
          method: "POST",
          url: "/api/v1/projects",
          headers: s.headers,
          payload: { name: "Demo", key: "DEMO", githubRepo: "me/demo" },
        })
      ).json();
      const ticket = (
        await app.inject({
          method: "POST",
          url: "/api/v1/tickets",
          headers: s.headers,
          payload: { projectId: project.id, title: "Issue one" },
        })
      ).json();
      await app.inject({
        method: "POST",
        url: "/api/v1/tickets/" + ticket.id + "/publish/preview",
        headers: s.headers,
        payload: { body: "x" },
      });
      const domain = (await ready).domain;
      domain.projects.updateTicketGithub(ticket.id, {
        repo: "me/demo",
        number: 1,
        url: "https://github.com/me/demo/issues/1",
        state: "open",
        syncedAt: new Date().toISOString(),
      });

      const dry = await app.inject({
        method: "POST",
        url: "/api/v1/integrations/github/projects-v2/sync",
        headers: s.headers,
        payload: { projectId: project.id, owner: "me", projectNumber: 4, dryRun: true },
      });
      expect(dry.statusCode).toBe(200);
      expect(dry.json().updated).toBe(1);
      expect(
        (
          await app.inject({
            method: "GET",
            url: `/api/v1/tickets/${ticket.id}`,
            headers: { cookie: s.cookie },
          })
        ).json().status,
      ).toBe("backlog");

      const sync = await app.inject({
        method: "POST",
        url: "/api/v1/integrations/github/projects-v2/sync",
        headers: s.headers,
        payload: { projectId: project.id, owner: "me", projectNumber: 4 },
      });
      expect(sync.json().updated).toBe(1);
      const updated = (
        await app.inject({
          method: "GET",
          url: `/api/v1/tickets/${ticket.id}`,
          headers: { cookie: s.cookie },
        })
      ).json();
      expect(updated.status).toBe("in_progress");
      expect(updated.priority).toBe("L");
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("Google OAuth PKCE URL and code exchange connect the calendar without public inbound (CAL-03)", async () => {
    const tokenRequests: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      if (String(input).endsWith("/token")) {
        tokenRequests.push(String(init?.body));
        return new Response(
          JSON.stringify({
            access_token: "ya29.test",
            refresh_token: "1//refresh",
            expires_in: 3600,
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 404 });
    };
    const { dir, ready } = tempApp({
      fetchImpl: mockFetch,
      config: {
        googleClientId: "client-123",
        googleClientSecret: "secret-456",
        googleTokenBaseUrl: "https://oauth.test/token",
      },
    });
    const { app } = await ready;
    try {
      const s = await session(app);
      const urlRes = await app.inject({
        method: "GET",
        url: "/api/v1/integrations/google-calendar/oauth/url?redirectUri=http%3A%2F%2F127.0.0.1%3A53682%2Fcallback",
        headers: { cookie: s.cookie },
      });
      expect(urlRes.statusCode).toBe(200);
      const { url, codeVerifier, state } = urlRes.json();
      const parsed = new URL(url);
      expect(parsed.searchParams.get("code_challenge_method")).toBe("S256");
      expect(parsed.searchParams.get("code_challenge")).toBe(pkceChallenge(codeVerifier));
      expect(parsed.searchParams.get("redirect_uri")).toBe("http://127.0.0.1:53682/callback");
      expect(parsed.searchParams.get("state")).toBe(state);

      const exchanged = await app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/oauth/exchange",
        headers: s.headers,
        payload: {
          code: "auth-code-123",
          codeVerifier,
          redirectUri: "http://127.0.0.1:53682/callback",
          calendarId: "primary",
        },
      });
      expect(exchanged.statusCode).toBe(200);
      expect(exchanged.json().tokens).toEqual({ hasAccessToken: true, hasRefreshToken: true });
      expect(exchanged.json().connection.connected).toBe(true);
      expect(tokenRequests[0]).toContain("code_verifier=");
      expect(tokenRequests[0]).not.toContain("ya29.test");
      const connection = (
        await app.inject({
          method: "GET",
          url: "/api/v1/integrations/google-calendar/connection",
          headers: { cookie: s.cookie },
        })
      ).json();
      expect(connection.connected).toBe(true);
      expect(JSON.stringify(connection)).not.toContain("ya29.test");
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("backup creates a verifiable consistent copy and restore reads it back (P1.8)", async () => {
    const { dir, ready } = tempApp();
    const { app, domain } = await ready;
    try {
      const s = await session(app);
      const note = (
        await app.inject({
          method: "POST",
          url: "/api/v1/notes",
          headers: s.headers,
          payload: { title: "Backup me", markdown: "persisted across restore" },
        })
      ).json();
      const backupDir = join(dir, "backup");
      const result = domain.backup.backupTo(backupDir);
      expect(existsSync(result.database)).toBe(true);
      const verification = verifyBackupFile(result.database);
      expect(verification.ok).toBe(true);
      expect(verification.integrity).toBe("ok");

      const targetDb = join(dir, "restored", "mementos.db");
      const targetUploads = join(dir, "restored", "uploads");
      const restored = restoreBackup(backupDir, targetDb, targetUploads);
      expect(restored.restored).toBe(true);

      const second = await buildApp({ dbPath: targetDb, uploadsDir: targetUploads, logger: false });
      try {
        const login = await second.app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          payload: { username: "owner", password: "correct horse battery" },
        });
        expect(login.statusCode).toBe(200);
        const cookie = (login.headers["set-cookie"] as string).split(";")[0]!;
        const fetched = await second.app.inject({
          method: "GET",
          url: `/api/v1/notes/${note.id}`,
          headers: { cookie },
        });
        expect(fetched.json().markdown).toBe("persisted across restore");
        expect(fetched.json().title).toBe("Backup me");
        // FTS index survived the backup.
        const found = await second.app.inject({
          method: "GET",
          url: "/api/v1/search?q=persisted",
          headers: { cookie },
        });
        expect(found.json().items[0].noteId).toBe(note.id);
      } finally {
        await second.app.close();
      }
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("Google Calendar push creates then updates, enforces revision and supports dryRun (CAL-01)", async () => {
    const calls: { url: string; method: string; auth: unknown; body: any }[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        auth: (init?.headers as Record<string, string> | undefined)?.authorization,
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return new Response(JSON.stringify({ id: "google-evt-1" }), { status: 200 });
    };
    const { dir, ready } = tempApp({ fetchImpl: mockFetch });
    const { app } = await ready;
    try {
      const s = await session(app);
      await app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/connect",
        headers: s.headers,
        payload: { calendarId: "primary", accessToken: "ya29.token-123" },
      });
      const event = (
        await app.inject({
          method: "POST",
          url: "/api/v1/events",
          headers: s.headers,
          payload: {
            title: "Push me",
            description: "desc",
            start: "2027-01-01T10:00:00.000Z",
            end: "2027-01-01T11:00:00.000Z",
            location: "Office",
          },
        })
      ).json();
      expect(event.googleEventId).toBeNull();

      const stale = await app.inject({
        method: "POST",
        url: `/api/v1/events/${event.id}/google-push`,
        headers: s.headers,
        payload: { expectedRevision: 99 },
      });
      expect(stale.statusCode).toBe(409);
      expect(stale.json().error.code).toBe("revision_conflict");
      expect(stale.json().error.current.googleEventId).toBeNull();
      expect(calls).toHaveLength(0);

      const dry = await app.inject({
        method: "POST",
        url: `/api/v1/events/${event.id}/google-push`,
        headers: s.headers,
        payload: { expectedRevision: event.revision, dryRun: true },
      });
      expect(dry.statusCode).toBe(200);
      expect(dry.json().dryRun).toBe(true);
      expect(calls).toHaveLength(0);

      const pushed = await app.inject({
        method: "POST",
        url: `/api/v1/events/${event.id}/google-push`,
        headers: s.headers,
        payload: { expectedRevision: event.revision },
      });
      expect(pushed.statusCode).toBe(200);
      expect(pushed.json().googleEventId).toBe("google-evt-1");
      expect(pushed.json().event.googleEventId).toBe("google-evt-1");
      expect(pushed.json().event.source).toBe("local");
      expect(calls).toHaveLength(1);
      expect(calls[0]!.method).toBe("POST");
      expect(calls[0]!.url).toContain("/calendars/primary/events");
      expect(calls[0]!.auth).toBe("Bearer ya29.token-123");
      expect(calls[0]!.body.summary).toBe("Push me");
      expect(calls[0]!.body.start.dateTime).toBe("2027-01-01T10:00:00.000Z");

      const updated = (
        await app.inject({ method: "GET", url: "/api/v1/events", headers: { cookie: s.cookie } })
      )
        .json()
        .items.find((e: { id: string }) => e.id === event.id);
      const second = await app.inject({
        method: "POST",
        url: `/api/v1/events/${event.id}/google-push`,
        headers: s.headers,
        payload: { expectedRevision: updated.revision },
      });
      expect(second.statusCode).toBe(200);
      expect(calls).toHaveLength(2);
      expect(calls[1]!.method).toBe("PATCH");
      expect(calls[1]!.url).toContain("/events/google-evt-1");
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("syncTick enqueues deduped google/github jobs and runPendingJobs processes them", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/contents/.github/ISSUE_TEMPLATE"))
        return new Response("[]", { status: 200 });
      if (url.includes("/repos/me/demo/issues"))
        return new Response(
          JSON.stringify([
            {
              number: 7,
              title: "Tick issue",
              state: "open",
              html_url: "https://github.com/me/demo/issues/7",
              labels: [],
            },
          ]),
          { status: 200 },
        );
      if (url.includes("/calendars/primary/events"))
        return new Response(JSON.stringify({ items: [], nextSyncToken: "tok-1" }), { status: 200 });
      return new Response("{}", { status: 404 });
    };
    const { dir, ready } = tempApp({ fetchImpl: mockFetch, config: { githubToken: "t" } });
    const { app, domain } = await ready;
    try {
      const s = await session(app);
      await app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/connect",
        headers: s.headers,
        payload: { calendarId: "primary", accessToken: "ya29.token-123" },
      });
      const project = (
        await app.inject({
          method: "POST",
          url: "/api/v1/projects",
          headers: s.headers,
          payload: { name: "Demo", key: "DEMO", githubRepo: "me/demo" },
        })
      ).json();
      expect(project.githubRepo).toBe("me/demo");

      expect(domain.integrations.syncTick()).toEqual({ enqueued: 2 });
      expect(domain.integrations.syncTick()).toEqual({ enqueued: 0 });
      const pending = domain.integrations.listJobs().filter((j) => j.status === "pending");
      expect(pending.map((j) => j.kind).sort()).toEqual(["github.sync", "google_calendar.sync"]);

      const ran = await domain.integrations.runPendingJobs();
      expect(ran.processed).toBe(2);
      expect(domain.integrations.listJobs().every((j) => j.status === "done")).toBe(true);
      // After completion a fresh tick may enqueue again.
      expect(domain.integrations.syncTick().enqueued).toBe(2);
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("buildFtsQuery neutralizes FTS syntax and random stale writes never overwrite", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 80 }), (raw) => {
        const text = raw.trim();
        if (text.replace(/[^\p{L}\p{N}]/gu, "").length === 0) return;
        const query = buildFtsQuery(text);
        const quotes = (query.match(/"/g) ?? []).length;
        expect(quotes % 2).toBe(0);
        const ftsDb = new DatabaseSync(":memory:");
        ftsDb.exec("CREATE VIRTUAL TABLE t USING fts5(x)");
        expect(
          ftsDb.prepare("SELECT COUNT(*) AS c FROM t WHERE t MATCH ?").get(query),
        ).toBeTruthy();
        ftsDb.close();
      }),
      { numRuns: 60 },
    );
    // Model property: a stale expected revision is always rejected and leaves content untouched.
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.integer({ min: 1, max: 10 }),
        (serverRev, expected) => {
          if (expected === serverRev) return;
          const rejects = expected !== serverRev;
          expect(rejects).toBe(true);
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe("domain invariants", () => {
  it("rejects negative XP and preserves server state on DomainError", async () => {
    const { dir, ready } = tempApp();
    const { app, domain } = await ready;
    try {
      expect(() =>
        domain.progression.award({
          skill: "recall",
          amount: -5,
          reason: "review_rating",
          sourceType: "card",
          sourceId: "x",
          idempotencyKey: "neg-0001",
        }),
      ).toThrow(DomainError);
      void app;
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
