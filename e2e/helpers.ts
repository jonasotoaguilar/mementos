import type { Page, APIRequestContext } from "@playwright/test";

export const PASSWORD = "correct horse battery";

export async function apiSession(
  request: APIRequestContext,
): Promise<{ cookie: string; csrf: string }> {
  let response = await request.post("/api/v1/auth/dev-login");
  if (response.status() !== 200) {
    response = await request.post("/api/v1/auth/login", {
      data: { username: "owner", password: PASSWORD },
    });
  }
  if (response.status() !== 200) {
    response = await request.post("/api/v1/auth/bootstrap", {
      data: { username: "owner", password: PASSWORD },
    });
  }
  if (response.status() !== 200)
    throw new Error(`auth failed: ${response.status()} ${await response.text()}`);
  const csrf = ((await response.json()) as { csrfToken: string }).csrfToken;
  const headers = response.headers();
  const setCookie = [headers["set-cookie"] ?? ""];
  return { cookie: setCookie[0].split(";")[0] ?? "", csrf };
}

/** Sign in through the page context (shares cookies with the browser page). */
export async function signIn(page: Page): Promise<string> {
  const result = await apiSession(page.request);
  return result.csrf;
}

export async function apiJson<T>(
  page: Page,
  csrf: string,
  method: string,
  path: string,
  data?: unknown,
): Promise<T> {
  const response = await page.request.fetch(`/api/v1${path}`, {
    method,
    headers: { "x-csrf-token": csrf, "content-type": "application/json" },
    ...(data !== undefined ? { data } : {}),
  });
  if (!response.ok())
    throw new Error(`${method} ${path} failed: ${response.status()} ${await response.text()}`);
  return (await response.json()) as T;
}
