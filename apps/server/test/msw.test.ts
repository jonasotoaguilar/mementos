import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { buildApp } from "../src/app.js";

const server = setupServer(
  http.get("https://api.github.com/repos/me/demo/issues", () =>
    HttpResponse.json([
      {
        number: 11,
        title: "MSW issue",
        state: "open",
        html_url: "https://github.com/me/demo/issues/11",
        labels: [{ name: "bug" }],
        milestone: null,
      },
    ]),
  ),
  http.get(
    "https://api.github.com/repos/me/demo/contents/.github/ISSUE_TEMPLATE",
    () => new HttpResponse(null, { status: 404 }),
  ),
  http.get("https://www.googleapis.com/calendar/v3/calendars/primary/events", () =>
    HttpResponse.json({
      items: [
        {
          id: "g-msw-1",
          status: "confirmed",
          summary: "MSW event",
          description: "from google",
          location: "Remote",
          updated: "2027-01-01T00:00:00.000Z",
          start: { dateTime: "2027-02-01T10:00:00.000Z" },
          end: { dateTime: "2027-02-01T11:00:00.000Z" },
        },
      ],
      nextSyncToken: "msw-token",
    }),
  ),
);

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
afterAll(() => server.close());

async function session(app: Awaited<ReturnType<typeof buildApp>>["app"]) {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/bootstrap",
    payload: { username: "owner", password: "correct horse battery" },
  });
  const cookie = (res.headers["set-cookie"] as string).split(";")[0]!;
  const csrf = res.json().csrfToken as string;
  return { cookie, csrf, headers: { cookie, "x-csrf-token": csrf } };
}

describe("external APIs via MSW (PRD §12.1)", () => {
  it("imports GitHub issues and syncs Google Calendar events through the HTTP API", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mementos-msw-"));
    const { app } = await buildApp({
      dbPath: join(dir, "test.db"),
      uploadsDir: join(dir, "uploads"),
      logger: false,
      config: { githubToken: "t" },
    });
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

      const imported = await app.inject({
        method: "POST",
        url: "/api/v1/integrations/github/import",
        headers: s.headers,
        payload: { repo: "me/demo" },
      });
      expect(imported.statusCode).toBe(200);
      expect(imported.json().imported).toBe(1);
      const tickets = (
        await app.inject({
          method: "GET",
          url: `/api/v1/projects/${project.id}/tickets`,
          headers: { cookie: s.cookie },
        })
      ).json().items;
      expect(tickets).toHaveLength(1);
      expect(tickets[0].title).toBe("MSW issue");
      expect(tickets[0].github.number).toBe(11);
      expect(tickets[0].labels).toContain("bug");

      await app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/connect",
        headers: s.headers,
        payload: { calendarId: "primary", accessToken: "ya29.msw-token" },
      });
      const synced = await app.inject({
        method: "POST",
        url: "/api/v1/integrations/google-calendar/sync",
        headers: s.headers,
        payload: {},
      });
      expect(synced.statusCode).toBe(200);
      expect(synced.json()).toMatchObject({ imported: 1, updated: 0, removed: 0, errors: [] });
      const events = (
        await app.inject({ method: "GET", url: "/api/v1/events", headers: { cookie: s.cookie } })
      ).json().items;
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        title: "MSW event",
        source: "google",
        externalId: "g-msw-1",
        location: "Remote",
      });
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
