import { buildApp } from "./app.js";
import { DEV_AGENT_TOKEN, DEV_USER } from "@mementos/domain";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? "8787");
const syncIntervalMs = Number(process.env.MEMENTOS_SYNC_INTERVAL_MS ?? "900000");

const { app, domain } = await buildApp();

if (process.env.MEMENTOS_DEV_AUTH === "1") {
  app.log.warn(
    `DEV AUTH ENABLED: login as ${DEV_USER.username} / ${DEV_USER.password} (or POST /api/v1/auth/dev-login); dev agent token: ${process.env.MEMENTOS_DEV_TOKEN ?? DEV_AGENT_TOKEN}`,
  );
}

async function syncTickAndRun(): Promise<void> {
  try {
    domain.integrations.syncTick();
    await domain.integrations.runPendingJobs();
  } catch (error) {
    app.log.error({ err: error }, "scheduled sync tick failed");
  }
}

let timer: ReturnType<typeof setInterval> | undefined;
if (Number.isFinite(syncIntervalMs) && syncIntervalMs > 0) {
  const initial = setTimeout(() => void syncTickAndRun(), 1000);
  initial.unref?.();
  timer = setInterval(() => void syncTickAndRun(), syncIntervalMs);
  timer.unref?.();
}

app.addHook("preClose", async () => {
  if (timer) clearInterval(timer);
});

try {
  await app.listen({ host, port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
