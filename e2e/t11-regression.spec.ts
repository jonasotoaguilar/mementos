import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { apiJson, signIn } from "./helpers.js";

test.describe.configure({ mode: "serial" });

function seriousViolations(violations: Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"]) {
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes[0]?.html.slice(0, 140)}`);
}

test("T11 regression: seeded-style data passes axe on Today/Projects/Study/Calendar and mobile layout", async ({
  page,
}) => {
  const csrf = await signIn(page);
  const today = new Date().toISOString().slice(0, 10);
  const project = await apiJson<{ id: string }>(page, csrf, "POST", "/projects", {
    name: "Regression Demo",
    key: "REG",
  });
  const blocked = await apiJson<{ id: string; revision: number }>(page, csrf, "POST", "/tickets", {
    projectId: project.id,
    title: "Blocked on API credentials",
    kind: "task",
    status: "ready",
  });
  await apiJson(page, csrf, "PATCH", `/tickets/${blocked.id}`, {
    expectedRevision: blocked.revision,
    blocked: true,
    blockedReason: "Waiting on design review",
  });
  await apiJson(page, csrf, "POST", "/tickets", {
    projectId: project.id,
    title: "Design review pass",
    kind: "task",
    status: "in_progress",
    priority: "L",
  });
  const note = await apiJson<{ id: string }>(page, csrf, "POST", "/notes", {
    title: "Team sync notes",
    markdown: "# Team sync notes\n\n- follow up",
  });
  await apiJson(page, csrf, "POST", "/events", {
    title: "Team sync",
    start: `${today}T10:00:00.000Z`,
    allDay: false,
    description: "",
    noteId: note.id,
  });
  await apiJson(page, csrf, "POST", "/tasks", { title: "Review today's agenda", dueDate: today });
  const notebook = await apiJson<{ id: string }>(page, csrf, "POST", "/notebooks", {
    title: "Algorithms",
    kind: "book",
  });
  await apiJson(page, csrf, "POST", "/cards", {
    front: "Big-O?",
    back: "Growth bound",
    state: "active",
    notebookId: notebook.id,
    source: "manual",
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [route, ready] of [
    ["/today", "Team sync"],
    ["/projects", "Blocked on API credentials"],
    ["/study", "Algorithms"],
    ["/calendar", "Team sync"],
  ] as const) {
    await page.goto(`/#${route}`);
    await expect(page.getByText(ready, { exact: false }).first()).toBeVisible();
    await page.waitForTimeout(250);
    const results = await new AxeBuilder({ page }).analyze();
    expect(seriousViolations(results.violations), route).toEqual([]);
  }

  // Today on a 390px mobile viewport also has zero serious/critical findings
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/today");
  await expect(page.getByText("Team sync", { exact: false }).first()).toBeVisible();
  const mobileAxe = await new AxeBuilder({ page }).analyze();
  expect(seriousViolations(mobileAxe.violations)).toEqual([]);

  // Study mobile stays within 390px (table scrolls inside its wrapper, page does not overflow)
  await page.goto("/#/study");
  await expect(page.getByRole("heading", { name: "Progress by topic" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  // Calendar outlined digits use a visible stroke colour (not transparent)
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/#/calendar");
  const outlined = page.locator(".cal-digit--outline");
  await expect(outlined.first()).toBeVisible();
  const strokes = await outlined.evaluateAll((nodes) =>
    nodes.map((node) => getComputedStyle(node).webkitTextStrokeColor),
  );
  expect(strokes.length).toBeGreaterThan(0);
  expect(strokes).not.toContain("rgba(0, 0, 0, 0)");

  // Inline content link in Today uses a high-contrast underline, and Projects uses group buttons (not a malformed tablist)
  await page.goto("/#/today");
  const noteLink = page.getByRole("link", { name: "note", exact: true }).first();
  const linkStyle = await noteLink.evaluate((el) => ({
    color: getComputedStyle(el).color,
    decoration: getComputedStyle(el).textDecorationLine,
  }));
  expect(linkStyle.color).toBe("rgb(7, 94, 107)");
  expect(linkStyle.decoration).toContain("underline");
  await page.goto("/#/projects");
  await expect(page.getByRole("tablist")).toHaveCount(0);
});
