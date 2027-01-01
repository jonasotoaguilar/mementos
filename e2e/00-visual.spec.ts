import { test, expect } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test("visual: sign-in screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "unauthorized", message: "Authentication required" } }),
    }),
  );
  await page.route("**/api/v1/auth/config", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ devAuth: false, userExists: true, authenticated: false }),
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  // P5 design: full-viewport slab background loaded, paper card, wordmark, no horizontal overflow.
  const bg = page.locator(".signin-bg");
  await expect(bg).toBeVisible();
  const bgImage = await bg.evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(bgImage).toContain("/backgrounds/bg-title-slabs-wide.png");
  const bgResponse = await page.request.get("/backgrounds/bg-title-slabs-wide.png");
  expect(bgResponse.status()).toBe(200);
  const cardStyle = await page.locator(".signin-card").evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, border: cs.borderTopColor, shadow: cs.boxShadow };
  });
  expect(cardStyle.bg).toBe("rgb(245, 241, 232)");
  expect(cardStyle.border).toBe("rgb(10, 10, 10)");
  expect(cardStyle.shadow).not.toBe("none");
  await expect(page.getByRole("heading", { level: 1, name: /mementos/i })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page).toHaveScreenshot("sign-in.png", { maxDiffPixelRatio: 0.02 });

  // Mobile layout keeps the background, card and no horizontal overflow.
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileBg = await page
    .locator(".signin-bg")
    .evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(mobileBg).toContain("/backgrounds/bg-title-slabs.png");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page.locator(".signin-card")).toBeVisible();
  await expect(page).toHaveScreenshot("sign-in-mobile.png", { maxDiffPixelRatio: 0.02 });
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
