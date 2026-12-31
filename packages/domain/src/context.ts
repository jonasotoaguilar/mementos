import type { Db } from "./db.js";
import { ulid } from "@mementos/contracts";

export interface DomainOptions {
  db: Db;
  clock?: () => Date;
  id?: () => string;
  uploadsDir?: string;
  fetchImpl?: typeof fetch;
  config?: Partial<DomainConfig>;
}

export interface DomainConfig {
  githubToken: string;
  githubBaseUrl: string;
  googleCalendarBaseUrl: string;
  googleClientId: string;
  googleClientSecret: string;
  googleAuthBaseUrl: string;
  googleTokenBaseUrl: string;
  sleep: (ms: number) => Promise<void>;
}

export interface Ctx {
  db: Db;
  now(): Date;
  nowIso(): string;
  id(): string;
  uploadsDir: string;
  fetchImpl: typeof fetch;
  config: DomainConfig;
}

export function createCtx(options: DomainOptions): Ctx {
  const clock = options.clock ?? (() => new Date());
  const idGen = options.id ?? (() => ulid());
  return {
    db: options.db,
    now: clock,
    nowIso: () => clock().toISOString(),
    id: idGen,
    uploadsDir: options.uploadsDir ?? ".mementos/uploads",
    fetchImpl: options.fetchImpl ?? fetch,
    config: {
      githubToken: options.config?.githubToken ?? process.env.GITHUB_TOKEN ?? "",
      githubBaseUrl: options.config?.githubBaseUrl ?? "https://api.github.com",
      googleCalendarBaseUrl:
        options.config?.googleCalendarBaseUrl ?? "https://www.googleapis.com/calendar/v3",
      googleClientId: options.config?.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? "",
      googleClientSecret:
        options.config?.googleClientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? "",
      googleAuthBaseUrl:
        options.config?.googleAuthBaseUrl ?? "https://accounts.google.com/o/oauth2/v2/auth",
      googleTokenBaseUrl:
        options.config?.googleTokenBaseUrl ?? "https://oauth2.googleapis.com/token",
      sleep:
        options.config?.sleep ??
        ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))),
    },
  };
}
