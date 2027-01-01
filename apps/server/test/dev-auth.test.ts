import { describe, expect, it, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildApp } from "../src/app.js";
import { createDomain, DEV_USER, DEV_AGENT_TOKEN, seedDemoData } from "@mementos/domain";

type App = Awaited<ReturnType<typeof buildApp>>;

async function makeApp(opts: { devAuth?: boolean; seedDemo?: boolean } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "mementos-dev-"));
  const built = await buildApp({
    dbPath: join(dir, "test.db"),
    uploadsDir: join(dir, "uploads"),
    logger: false,
    ...opts,
  });
  return { ...built, dir };
}

describe("dev auth + demo seed (S6)", () => {
  let built: (App & { dir: string }) | undefined;
  afterEach(async () => {
    if (built) {
      await built.app.close();
      rmSync(built.dir, { recursive: true, force: true });
      built = undefined;
    }
  });

  it("devAuth creates tester, config/dev-login work (POST+GET), cookie authenticates, agent token scopes", async () => {
    built = await makeApp({ devAuth: true });
    const { app, domain } = built;
    expect(domain.auth.userCount()).toBe(1);
    expect(domain.auth.ensureUser(DEV_USER).username).toBe("tester");
    expect(domain.auth.ensureUser(DEV_USER).id).toBe(domain.auth.ensureUser(DEV_USER).id);
    // idempotent token: same id on second call
    const t1 = domain.auth.ensureAgentToken({
      name: "dev-agent",
      token: DEV_AGENT_TOKEN,
      scopes: ["read", "write", "publish"],
    });
    const t2 = domain.auth.ensureAgentToken({
      name: "dev-agent",
      token: DEV_AGENT_TOKEN,
      scopes: ["read", "write", "publish"],
    });
    expect(t2.id).toBe(t1.id);
    expect(t1.prefix).toBe("mmt_dev");
    expect(JSON.stringify(t1)).not.toContain(DEV_AGENT_TOKEN);

    const cfg = await app.inject({ method: "GET", url: "/api/v1/auth/config" });
    expect(cfg.statusCode).toBe(200);
    expect(cfg.json()).toEqual({ devAuth: true, userExists: true, authenticated: false });

    const post = await app.inject({ method: "POST", url: "/api/v1/auth/dev-login" });
    expect(post.statusCode).toBe(200);
    const info = post.json();
    expect(info.user.username).toBe("tester");
    expect(info.authMode).toBe("session");
    expect(post.headers["set-cookie"]).toBeTruthy();
    const cookie = (post.headers["set-cookie"] as string).split(";")[0]!;

    const get = await app.inject({ method: "GET", url: "/api/v1/auth/dev-login" });
    expect(get.statusCode).toBe(200);
    expect(get.json().user.username).toBe("tester");

    const me = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { cookie },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.username).toBe("tester");

    // agent token: write + read + publish
    const agent = { authorization: `Bearer ${DEV_AGENT_TOKEN}` };
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/notes",
      headers: agent,
      payload: { markdown: "agent dev note" },
    });
    expect(created.statusCode).toBe(200);
    const exp = await app.inject({ method: "GET", url: "/api/v1/export", headers: agent });
    expect(exp.statusCode).toBe(200);

    const project = domain.projects.createProject({
      name: "P",
      key: "P",
      description: "",
    });
    const ticket = domain.projects.createTicket({
      projectId: project.id,
      title: "Publish me",
      kind: "task",
    });
    const pub = await app.inject({
      method: "POST",
      url: `/api/v1/tickets/${ticket.id}/publish`,
      headers: agent,
      payload: { expectedRevision: ticket.revision, body: "hello", dryRun: true },
    });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().dryRun).toBe(true);
  });

  it("without devAuth: config false and dev-login 404 (POST+GET)", async () => {
    built = await makeApp();
    const cfg = await built.app.inject({ method: "GET", url: "/api/v1/auth/config" });
    expect(cfg.json()).toEqual({ devAuth: false, userExists: false, authenticated: false });
    for (const method of ["POST", "GET"] as const) {
      const res = await built.app.inject({
        method,
        url: "/api/v1/auth/dev-login",
      });
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("not_found");
    }
  });

  it("production guard throws", async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const dir = mkdtempSync(join(tmpdir(), "mementos-dev-prod-"));
      try {
        await expect(
          buildApp({
            dbPath: join(dir, "t.db"),
            uploadsDir: join(dir, "u"),
            logger: false,
            devAuth: true,
          }),
        ).rejects.toThrow("MEMENTOS_DEV_AUTH cannot be enabled in production");
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    } finally {
      if (prev === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prev;
    }
  });

  it("seedDemoData seeds deterministically and is idempotent", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mementos-seed-"));
    const domain = createDomain({
      dbPath: join(dir, "t.db"),
      uploadsDir: join(dir, "u"),
    });
    try {
      const first = seedDemoData(domain);
      expect(first.seeded).toBe(true);
      expect(first.projectId).toBeTruthy();
      expect(first.noteIds).toHaveLength(5);
      // XP untouched
      const summary = domain.progression.summary();
      expect(summary.level.totalXp).toBe(0);

      const counts = () => ({
        notes: domain.notes.list({ limit: 200 }).items.length,
        tickets: domain.projects.listTickets({ limit: 200 }).items.length,
        cards: domain.study.listCards({ limit: 200 }).items.length,
        tasks: domain.planning.listTasks({ limit: 200 }).items.length,
        events: domain.planning.listEvents({ limit: 200 }).items.length,
        notebooks: domain.study.listNotebooks().length,
      });
      const before = counts();
      expect(before.tickets).toBe(4);
      expect(before.cards).toBe(3);
      expect(before.tasks).toBe(2);
      // >=1: the syncToCalendar task also creates a calendar event; Team sync must exist
      expect(before.events).toBeGreaterThanOrEqual(1);
      expect(
        domain.planning.listEvents({ limit: 200 }).items.some((e) => e.title === "Team sync"),
      ).toBe(true);
      expect(before.notebooks).toBe(1);
      expect(before.notes).toBeGreaterThanOrEqual(5 + 4); // 5 seeded + 4 ticket notes

      // content checks
      const notes = domain.notes.list({ limit: 200 }).items;
      const byTitle = (t: string) => notes.find((n) => n.title === t);
      expect(byTitle("Welcome to Mementos")!.markdown).toContain("[[Cornell study guide]]");
      expect(byTitle("Welcome to Mementos")!.markdown).toContain("[[Interactive cells demo]]");
      const cells = byTitle("Interactive cells demo")!.markdown;
      const order = ["```js", "```html", "```sql", "```python"].map((s) => cells.indexOf(s));
      expect(order.every((v) => v >= 0)).toBe(true);
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(cells).toContain("print(sum(range(10)))");
      const cornell = byTitle("Cornell study guide")!.markdown;
      expect(cornell).toContain("## Cue");
      expect(cornell).toContain("## Notes");
      expect(cornell).toContain("## Summary");

      const tickets = domain.projects.listTickets({ limit: 200 }).items;
      const design = tickets.find((t) => t.title === "Design review pass")!;
      expect(design.status).toBe("in_progress");
      expect(design.priority).toBe("L");
      expect(design.labels).toEqual(["demo", "design"]);
      const blocked = tickets.find((t) => t.title === "Blocked on API credentials")!;
      expect(blocked.status).toBe("ready");
      expect(blocked.blocked).toBe(true);
      expect(blocked.blockedReason).toBe("Waiting on design review");

      const cards = domain.study.listCards({ limit: 200 }).items;
      const draft = cards.find((c) => c.front.includes("Dijkstra"))!;
      expect(draft.state).toBe("draft");
      expect(cards.filter((c) => c.state === "active")).toHaveLength(2);

      const second = seedDemoData(domain);
      expect(second).toEqual({ seeded: false });
      expect(counts()).toEqual(before);
    } finally {
      domain.db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("seedDemo via buildApp option runs once at startup", async () => {
    built = await makeApp({ devAuth: true, seedDemo: true });
    const tickets = built.domain.projects.listTickets({ limit: 200 }).items;
    expect(tickets).toHaveLength(4);
  });
});
