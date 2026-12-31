import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers.js";

test.describe.configure({ mode: "serial" });

test("mobile navigation, hub menu, capture sheet and Notes FAB", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/today");
  const nav = page.getByRole("navigation", { name: "Mobile primary navigation" });
  await expect(nav).toBeVisible();
  await expect(nav.locator("> *")).toHaveCount(5);
  await expect(nav.getByText("Today")).toBeVisible();
  await expect(nav.getByText("Inbox")).toBeVisible();
  await expect(nav.getByText("Menu")).toBeVisible();
  await expect(nav.getByText("Study")).toBeVisible();
  await expect(nav.getByText("Notes")).toBeVisible();

  // Hub grid opens from center Menu, lists only sections outside the navbar and Capture; Escape closes.
  await nav.getByRole("button", { name: "Menu" }).click();
  const hub = page.getByRole("menu", { name: "All sections" });
  await expect(hub).toBeVisible();
  const labels = await hub.getByRole("menuitem").allTextContents();
  expect(labels).toEqual(["Projects", "Knowledge", "Calendar", "Profile", "Workspace", "Capture"]);
  await page.keyboard.press("Escape");
  await expect(hub).toBeHidden();

  // Choosing a section from the hub takes the fifth slot; Notes moves into the hub.
  await nav.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Calendar", exact: true })).toBeVisible();
  await expect(nav.getByText("Calendar")).toBeVisible();
  await expect(nav.getByText("Notes")).toHaveCount(0);
  await nav.getByRole("button", { name: "Menu" }).click();
  const labelsAfter = await page.getByRole("menuitem").allTextContents();
  expect(labelsAfter).toContain("Notes");
  expect(labelsAfter).not.toContain("Calendar");

  // Capture plate opens the quick note sheet (bottom sheet variant)
  await page.getByRole("menuitem", { name: "Capture" }).click();
  const dialog = page.getByRole("dialog", { name: "Quick note" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Capture", { exact: true }).fill("Captured from the hub on mobile");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/v1/search?q=Captured");
      const data = (await response.json()) as { items: unknown[] };
      return data.items.length;
    })
    .toBeGreaterThan(0);

  // Notes FAB speed-dial only on Notes page (UX-NAV-04)
  await page.goto("/#/notes");
  const fab = page.locator(".notes-fab");
  await expect(fab).toBeVisible();
  await expect(fab).toHaveAttribute("aria-expanded", "false");
  await fab.click();
  await expect(fab).toHaveAttribute("aria-expanded", "true");
  await expect(fab).toContainText("✕");
  const fabItems = page.getByRole("menuitem");
  await expect(fabItems).toHaveCount(6);
  expect(await fabItems.allTextContents()).toEqual([
    "✎Quick note",
    "📄Note",
    "☑Checklist",
    "✓Task",
    "⏰Reminder",
    "▣Study card",
  ]);
  await page.keyboard.press("Escape");
  await expect(fab).toHaveAttribute("aria-expanded", "false");
  await fab.click();
  await page.locator(".fab-action").nth(1).click();
  await expect(page.getByRole("dialog", { name: "Note" })).toBeVisible();
  await page.getByRole("dialog", { name: "Note" }).getByRole("button", { name: "Cancel" }).click();
  await page.goto("/#/today");
  await expect(page.locator(".notes-fab")).toHaveCount(0);

  // Touch targets on the mobile nav are at least 44x44
  const boxes = await nav.locator(".mementos-nav-item, .m-nav-hub").evaluateAll((elements) =>
    elements.map((el) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    }),
  );
  for (const box of boxes) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }

  // Mobile new note from top bar New popover keeps PRD action order
  await page.goto("/#/notes");
  await page.getByRole("button", { name: /New/ }).first().click();
  const items = page.getByRole("menuitem");
  expect(await items.allTextContents()).toEqual([
    "Quick note",
    "Note",
    "Checklist",
    "Task",
    "Reminder",
    "Study card",
  ]);
  await page.getByRole("menuitem", { name: "Task" }).click();
  const taskDialog = page.getByRole("dialog", { name: "Task" });
  await expect(taskDialog).toBeVisible();
  await taskDialog.getByLabel("Title").fill("Mobile planned task");
  await expect(taskDialog.getByText(/Calendar preview/)).toBeVisible();
  await taskDialog.getByLabel("Sync to Calendar").isChecked();
  await taskDialog.getByRole("button", { name: "Save" }).click();
  await expect(taskDialog).toBeHidden();
  await page.goto("/#/calendar");
  await expect(page.locator(".cal-list")).toContainText("Mobile planned task");
});

test("accessibility audit (axe) on core views", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const routes = [
    "/#/today",
    "/#/inbox",
    "/#/notes",
    "/#/search",
    "/#/templates",
    "/#/calendar",
    "/#/profile",
    "/#/workspace",
    "/#/settings",
  ];
  const failures: string[] = [];
  for (const route of routes) {
    await page.goto(route);
    await page.waitForTimeout(300);
    const results = await new AxeBuilder({ page }).analyze();
    for (const violation of results.violations) {
      if (violation.impact === "critical" || violation.impact === "serious") {
        failures.push(
          `${route} :: ${violation.id} (${violation.impact}) x${violation.nodes.length} :: ${violation.nodes[0]?.html.slice(0, 120)}`,
        );
      }
    }
  }
  expect(failures, failures.join("\n")).toEqual([]);
});
