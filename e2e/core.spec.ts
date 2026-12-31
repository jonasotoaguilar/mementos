import { test, expect } from "@playwright/test";
import { apiJson, signIn } from "./helpers.js";

test.describe.configure({ mode: "serial" });

test("core desktop flow: capture, edit, search, revisions and offline sync", async ({
  page,
  context,
}) => {
  const csrf = await signIn(page);
  await page.goto("/#/today");
  await expect(page.getByRole("heading", { name: /Today/ })).toBeVisible();

  // Capture to Inbox
  await page
    .getByLabel("Capture", { exact: true })
    .fill("# First capture\n\nMarkdown body with **semantic** text");
  await page.getByRole("button", { name: "Save to Inbox" }).click();
  await expect(page.getByRole("status")).toContainText("Captured to Inbox");

  // Open from Inbox and edit with CodeMirror, verify live preview and revisions
  await page.goto("/#/inbox");
  await page.getByRole("link", { name: /First capture/ }).click();
  await expect(page.locator(".cm-content")).toBeVisible();
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+A");
  await page.keyboard.type("# Edited title\n\nEdited **Markdown** body");
  await expect(page.locator(".md-preview h1")).toHaveText("Edited title");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved revision 2");
  await expect(page.locator(".revisions li")).toHaveCount(2);
  // Restore revision 1 keeps later history
  await page.locator(".revisions li").last().getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("status")).toContainText("Restored into revision 3");
  await expect(page.locator(".md-preview h1")).toHaveText("First capture");
  await expect(page.locator(".revisions li")).toHaveCount(3);

  // Command palette → Search
  await page.keyboard.press("Control+K");
  const paletteInput = page.getByLabel("Command or search");
  await expect(paletteInput).toBeVisible();
  await paletteInput.fill("Search");
  await paletteInput.press("Enter");
  await expect(page.getByRole("heading", { name: "Search" })).toBeVisible();
  await page.getByLabel("Search notes").fill("First capture");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator(".m-plate").first()).toContainText("First capture");
  // Rebuild the index
  await page.getByRole("button", { name: "Rebuild index" }).click();
  await expect(page.getByText("Search index rebuilt")).toBeVisible();

  // Offline capture queued and synced exactly once on reconnect
  await page.goto("/#/inbox");
  await context.setOffline(true);
  await page.getByLabel("Capture", { exact: true }).fill("Queued offline capture gamma");
  await page.getByRole("button", { name: "Save to Inbox" }).click();
  await expect(page.getByRole("status").first()).toContainText("queued for sync");
  await context.setOffline(false);
  await expect
    .poll(
      async () => {
        const response = await page.request.get(`/api/v1/search?q=gamma`);
        if (!response.ok()) return -1;
        const data = (await response.json()) as { items: { title: string }[] };
        return data.items.filter((item) => item.title.includes("Queued offline")).length;
      },
      { timeout: 20_000 },
    )
    .toBe(1);
  await page.reload();
  await expect(page.getByRole("link", { name: /Queued offline capture gamma/ })).toHaveCount(1);
  // Editing via API requires revision protection (stale rejected)
  const notes = (await (await page.request.get("/api/v1/notes?limit=100")).json()) as {
    items: { id: string; title: string; revision: number; markdown: string }[];
  };
  const target = notes.items.find((note) => note.title.includes("Queued offline"));
  expect(target).toBeTruthy();
  const stale = await page.request.patch(`/api/v1/notes/${target!.id}`, {
    headers: { "x-csrf-token": csrf },
    data: { expectedRevision: target!.revision + 5, markdown: "overwrite" },
  });
  expect(stale.status()).toBe(409);
  const staleBody = (await stale.json()) as {
    error: { code: string; current: { markdown: string } };
  };
  expect(staleBody.error.code).toBe("revision_conflict");
  expect(staleBody.error.current.markdown).toContain("Queued offline");
});

test("interactive cells run isolated, enforce CSP, timeout and cancellation", async ({ page }) => {
  const csrf = await signIn(page);
  const markdown = [
    "# Cells",
    "",
    "```js",
    "await new Promise((resolve) => setTimeout(resolve, 400)); const value = 6 * 7; console.log(value);",
    "```",
    "",
    "```html",
    "<h1 id='inside'>HTML inside sandbox</h1>",
    "```",
    "",
    "```sql",
    "CREATE TABLE t (n INTEGER); INSERT INTO t VALUES (42); SELECT n AS answer FROM t;",
    "```",
    "",
    "```js",
    "const response = await fetch('/api/v1/health'); console.log(response.status);",
    "```",
    "",
    "```js",
    "console.log('still running'); await new Promise((resolve) => setTimeout(resolve, 8000));",
    "```",
  ].join("\n");
  const note = await apiJson<{ id: string }>(page, csrf, "POST", "/notes", {
    title: "Cells note",
    markdown,
  });
  await page.goto(`/#/notes/${note.id}`);
  const cells = page.locator(".cell-card");
  await expect(cells).toHaveCount(5);

  // Every fenced block is inert until explicitly enabled
  await expect(page.getByRole("button", { name: "Run cell" })).toHaveCount(0);

  // JS cell
  const jsCard = cells.nth(0);
  await jsCard.getByLabel("Enable execution").check();
  await jsCard.getByRole("button", { name: "Run cell" }).click();
  await expect(jsCard.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
  await expect(jsCard.locator("iframe")).not.toHaveAttribute("sandbox", /allow-same-origin/);
  await expect(jsCard.locator(".cell-card__output")).toContainText("42");

  // HTML cell renders inside the sandboxed frame
  const htmlCard = cells.nth(1);
  await htmlCard.getByLabel("Enable execution").check();
  await htmlCard.getByRole("button", { name: "Run cell" }).click();
  await expect(htmlCard.locator("iframe").contentFrame().locator("#inside")).toHaveText(
    "HTML inside sandbox",
  );
  await expect(htmlCard.locator(".cell-card__output")).toContainText("Rendered HTML/CSS preview");

  // SQLite WASM cell runs locally without network
  const sqlCard = cells.nth(2);
  await sqlCard.getByLabel("Enable execution").check();
  await sqlCard.getByRole("button", { name: "Run cell" }).click();
  await expect(sqlCard.locator(".cell-card__output")).toContainText("answer", { timeout: 20_000 });
  await expect(sqlCard.locator(".cell-card__output")).toContainText("42");

  // CSP blocks network access from the sandbox (no credentials reachable)
  const fetchCard = cells.nth(3);
  await fetchCard.getByLabel("Enable execution").check();
  await fetchCard.getByRole("button", { name: "Run cell" }).click();
  await expect(fetchCard.locator(".cell-card__output")).toContainText(/fetch|error|violat/i, {
    timeout: 15_000,
  });
  await expect(fetchCard.locator(".cell-card__output")).not.toContainText("200");

  // Timeout terminates the iframe; Cancel aborts immediately
  const slowCard = cells.nth(4);
  await slowCard.getByLabel("Enable execution").check();
  await slowCard.getByRole("button", { name: "Run cell" }).click();
  await slowCard.getByRole("button", { name: "Cancel" }).click();
  await expect(slowCard.locator(".cell-card__output")).toContainText("cancelled");
  await slowCard.getByRole("button", { name: "Run cell" }).click();
  await expect(slowCard.locator(".cell-card__output")).toContainText("timed out", {
    timeout: 12_000,
  });
  await expect(slowCard.locator("iframe")).toHaveCount(0);

  // The enabled state persisted with the note
  const refetched = await apiJson<{ properties: { cells?: unknown[] } }>(
    page,
    csrf,
    "GET",
    `/notes/${note.id}`,
  );
  expect(refetched.properties.cells?.length).toBe(5);
});

test("study, projects, calendar, profile and audio flows", async ({ page }) => {
  const csrf = await signIn(page);

  // ---- Study: create card, review session, XP and medals
  await page.goto("/#/study");
  await page.getByLabel("Front", { exact: true }).fill("Capital of France?");
  await page.getByLabel("Back", { exact: true }).fill("Paris");
  await page.getByRole("button", { name: "Add card" }).click();
  await expect(page.getByText("Capital of France?").first()).toBeVisible();
  await page
    .getByRole("button", { name: /^Review/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Start review session" }).click();
  await page.getByRole("button", { name: "Reveal answer" }).click();
  await expect(page.locator(".flashcard-back")).toHaveText("Paris");
  await page.getByRole("button", { name: /Good.*7d · 8 XP/ }).click();
  await page.getByRole("button", { name: "Finish now" }).click();
  await expect(page.getByRole("status")).toContainText("Session complete", { timeout: 20_000 });

  // ---- Projects: create, ticket, Done XP once, publish safety
  await page.goto("/#/projects");
  const alreadyHasProjects = await page
    .getByRole("heading", { name: "Create your first project" })
    .count();
  if (alreadyHasProjects > 0) {
    await page.getByLabel("Name").fill("Mementos App");
    await page.getByLabel("Key (e.g. MEM)").fill("MEM");
    await page.getByRole("button", { name: "Create project" }).click();
  }
  await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "issues" }).click();
  await page.getByLabel("New ticket title").fill("Ship release notes");
  await page.getByRole("button", { name: "New ticket" }).click();
  await expect(page.getByRole("button", { name: /^MEM-\d+$/ })).toBeVisible();
  await page
    .getByRole("button", { name: /^MEM-\d+$/ })
    .first()
    .click();
  await expect(page.locator(".ticket-detail")).toBeVisible();
  // Publish preview blocks secrets and never leaks note body
  await page.getByLabel("Public issue body").fill("token ghp_1234567890abcdefghij1234567890abcd");
  await page.getByRole("button", { name: "Preview & safety scan" }).click();
  await expect(page.locator(".publish-preview")).toContainText("Blocked");
  await page.getByLabel("Public issue body").fill("Public summary of the release");
  await page.getByRole("button", { name: "Dry run" }).click();
  await expect(page.getByRole("status").first()).toContainText("Dry run: nothing was published");
  // Move to Done → Craft XP once and First Ship medal
  await page.getByLabel("Status", { exact: true }).selectOption("done");
  await expect(page.getByRole("status").first()).toContainText(/Saved MEM-/);
  await page.goto("/#/profile");
  await page.getByRole("button", { name: "Medals", exact: true }).click();
  await expect(page.locator(".medals")).toContainText("First Ship");
  await page.getByRole("button", { name: "Ledger", exact: true }).click();
  await expect(page.locator(".data-table")).toContainText("ticket_done");
  await page.getByRole("button", { name: "Attributes", exact: true }).click();
  await expect(page.locator(".skill-row")).toHaveCount(5);

  // ---- Calendar: task due today shows TODAY flag, month nav and filter
  await page.goto("/#/calendar");
  await page.getByLabel("Title", { exact: true }).first().fill("Pay rent");
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.locator(".cal-list")).toContainText("Pay rent");
  await expect(page.locator(".cal-today").first()).toBeVisible();
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(page.locator(".cal-toolbar")).toContainText("Whole month");
  await page.getByRole("button", { name: "Previous month" }).click();
  await page.locator(".cal-cell:not(.cal-cell--blank)").nth(9).click();
  await expect(page.locator(".cal-toolbar")).toContainText("Filtered:");
  await page.locator(".cal-month-title").click();
  await expect(page.locator(".cal-toolbar")).toContainText("Whole month");

  // ---- Profile dossier sections and challenges
  await page.goto("/#/profile");
  await expect(page.getByRole("button", { name: "Identity", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Identity", exact: true }).click();
  await page.getByLabel("Display name").fill("Alex Rivera");
  await page.getByRole("button", { name: "Save identity" }).click();
  await expect(page.getByRole("status")).toContainText("Identity saved");
  await page.getByRole("button", { name: "Ship 2 tickets (weekly)" }).click();
  await expect(page.locator(".challenges")).toContainText("Ship tickets");
  await page.getByRole("button", { name: "Dismiss" }).first().click();
  await expect(page.locator(".challenges")).toContainText("dismissed");

  // ---- Audio: default off, M key toggles and persists
  await page.goto("/#/today");
  const toggle = page.locator(".audio-toggle");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("m");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator(".audio-toggle")).toHaveAttribute("aria-pressed", "true");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("m");
  await expect(page.locator(".audio-toggle")).toHaveAttribute("aria-pressed", "false");

  // ---- Workspace export contains notes, progression ledger and templates
  const bundle = await apiJson<{ notes: unknown[]; xpEvents: unknown[]; templates: unknown[] }>(
    page,
    csrf,
    "GET",
    "/export",
  );
  expect(bundle.notes.length).toBeGreaterThan(0);
  expect(bundle.xpEvents.length).toBeGreaterThan(0);
  expect(bundle.templates.length).toBeGreaterThanOrEqual(20);
});

test("PWA manifest with share target and service worker", async ({ page }) => {
  await signIn(page);
  await page.goto("/#/today");
  const manifestHref = await page.evaluate(
    () => document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? null,
  );
  expect(manifestHref).toBeTruthy();
  const manifestResponse = await page.request.get(manifestHref!);
  expect(manifestResponse.ok()).toBe(true);
  const manifest = (await manifestResponse.json()) as {
    share_target?: { action?: string; params?: Record<string, string> };
    icons?: unknown[];
  };
  expect(manifest.share_target?.params?.text).toBe("text");
  expect(manifest.icons?.length).toBeGreaterThanOrEqual(2);
  const swReady = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(registration);
  });
  expect(swReady).toBe(true);
});

test("python cell runs through the self-hosted Pyodide runtime without external network", async ({
  page,
}) => {
  const csrf = await signIn(page);
  const note = await apiJson<{ id: string }>(page, csrf, "POST", "/notes", {
    title: "Python cell",
    markdown: "```python\nprint(6 * 7)\n```",
  });
  await page.goto(`/#/notes/${note.id}`);
  const card = page.locator(".cell-card").first();
  await card.getByLabel("Enable execution").check();
  await card.getByRole("button", { name: "Run cell" }).click();
  await expect(card.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
  await expect(card.locator(".cell-card__output")).toContainText("42", { timeout: 40_000 });
});
