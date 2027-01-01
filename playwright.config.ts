import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const localChromium = "/home/sv-home/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome";
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  (existsSync(localChromium) ? localChromium : undefined);

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:8799",
    launchOptions: executablePath ? { executablePath } : {},
    screenshot: "only-on-failure",
    trace: "off",
    serviceWorkers: "allow",
  },
  webServer: {
    command:
      "rm -rf /tmp/mementos-e2e && mkdir -p /tmp/mementos-e2e && MEMENTOS_DB=/tmp/mementos-e2e/db.sqlite MEMENTOS_UPLOADS=/tmp/mementos-e2e/uploads HOST=127.0.0.1 PORT=8799 LOG_LEVEL=warn MEMENTOS_DEV_AUTH=1 pnpm --filter @mementos/server start",
    url: "http://127.0.0.1:8799/api/v1/health",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
