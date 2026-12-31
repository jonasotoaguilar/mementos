import { test, expect } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test("visual: sign-in screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page).toHaveScreenshot("sign-in.png", { maxDiffPixelRatio: 0.02 });
});

test("visual: profile dossier on a fresh workspace", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.request.post("/api/v1/auth/bootstrap", {
    data: { username: "owner", password: "correct horse battery" },
  });
  await page.goto("/#/profile");
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
  await expect(page.locator(".dossier")).toBeVisible();
  await expect(page).toHaveScreenshot("profile.png", {
    maxDiffPixelRatio: 0.02,
    mask: [page.locator(".muted"), page.locator(".challenges")],
  });
});
