import { test, expect } from "@playwright/test";
import { signIn, apiJson } from "./helpers.js";
test.describe.configure({ mode: "serial" });

test("motion hover transition and reduced-motion disables lift", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/#/today");
  const btn = page.locator(".new-button").first();
  await expect(btn).toBeVisible();
  const dur = await btn.evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(dur).toContain("0.14s");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await btn.hover();
  const style = await btn.evaluate((el) => {
    const s = getComputedStyle(el);
    return { d: s.transitionDuration, t: s.transform };
  });
  expect(style.d === "0s" || style.t === "none").toBeTruthy();
});

test("section folding in markdown preview", async ({ page }) => {
  const csrf = await signIn(page);
  const note: any = await apiJson(page, csrf, "POST", "/notes", {
    title: "Fold E2E",
    markdown: "# Fold E2E\n\n## First\n\nAlphaParaVisible\n\n## Second\n\nBetaPara\n",
  });
  await page.goto(`/#/notes/${note.id}`);
  await expect(page.locator(".section-fold").first()).toBeVisible();
  const preview = page.getByRole("region", { name: "Rendered preview" });
  await expect(preview.getByText("AlphaParaVisible")).toBeVisible();
  await page.locator(".section-fold").first().click();
  await expect(page.locator(".section-fold").first()).toHaveAttribute("aria-expanded", "false");
  await expect(preview.getByText("AlphaParaVisible")).toBeHidden();
  await page.locator(".section-fold").first().click();
  await expect(preview.getByText("AlphaParaVisible")).toBeVisible();
});

test("Cornell recall mode", async ({ page }) => {
  const csrf = await signIn(page);
  const note: any = await apiJson(page, csrf, "POST", "/notes", {
    title: "Cornell E2E",
    markdown: "# Cornell\n\n## Cue\n- Q1\n- Q2\n\n## Notes\n- A1\n- A2\n\n## Summary\nSum gry",
  });
  await page.goto(`/#/notes/${note.id}`);
  await page.getByRole("button", { name: "Recall mode" }).click();
  const recall = page.locator(".cornell-recall");
  await expect(recall.getByText("Q1")).toBeVisible();
  await expect(recall.getByText("A1", { exact: true })).toHaveCount(0);
  await recall.getByRole("button", { name: "Reveal answer" }).first().click();
  await expect(recall.getByText("A1", { exact: true })).toBeVisible();
  await expect(recall.getByText("A2", { exact: true })).toHaveCount(0);
  await expect(recall.getByText("Sum gry")).toBeVisible();
});

test("custom template edit via UI and cache toggle off clears drafts", async ({ page }) => {
  const csrf = await signIn(page);
  const tpl: any = await apiJson(page, csrf, "POST", "/templates", {
    slug: "e2e-editable",
    name: "EditableOrig",
    category: "general",
    description: "d",
    markdown: "# {{title}}\n",
    fields: [{ key: "title", label: "Title", type: "text", required: true }],
  });
  await page.goto("/#/templates");
  await expect(page.getByText("EditableOrig")).toBeVisible();
  await page
    .locator("article", { hasText: "EditableOrig" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: /Edit template/ });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Name").fill("EditableRenamed");
  await dialog.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText("EditableRenamed")).toBeVisible();
  // cleanup via API
  await apiJson(page, csrf, "DELETE", `/templates/${tpl.id}`).catch(() => {});
  // cache toggle
  await page.goto("/#/settings");
  await page.evaluate(() => localStorage.setItem("mementos:draft:x", "1"));
  await page.getByLabel(/Local drafts/).uncheck();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mementos:cache"))).toBe("off");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mementos:draft:x"))).toBeNull();
  await page.getByLabel(/Local drafts/).check();
});

test("calendar linked note and google push mocked", async ({ page }) => {
  const csrf = await signIn(page);
  const note: any = await apiJson(page, csrf, "POST", "/notes", {
    title: "LinkedNoteXYZ",
    markdown: "# Linked\n",
  });
  await page.route("**/api/v1/events/*/google-push", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        event: {
          id: "mock",
          revision: 2,
          googleEventId: "g-1",
          title: "PushEventXYZ",
          noteId: note.id,
        },
        googleEventId: "g-1",
        dryRun: false,
      }),
    });
  });
  await page.goto("/#/calendar");
  await page.getByLabel("Linked note").selectOption({ label: "LinkedNoteXYZ" });
  // Title inputs: first in New event plate - use placeholder scoping via plate heading
  const eventPlate = page.locator(".m-plate", { hasText: "New event" });
  await eventPlate.getByLabel("Title").fill("PushEventXYZ");
  await eventPlate.getByRole("button", { name: "Add event" }).click();
  await expect(page.locator(".cal-list")).toContainText("PushEventXYZ");
  await expect(page.locator(".cal-list")).toContainText("Linked note");
  const push = page.getByRole("button", { name: "Push to Google Calendar" }).first();
  if (await push.count()) {
    await push.click();
    await expect(page.getByText("Linked to Google").first())
      .toBeVisible({ timeout: 10000 })
      .catch(async () => {
        await expect(page.locator(".cal-list")).toContainText("Pushed to Google Calendar");
      });
  }
});
