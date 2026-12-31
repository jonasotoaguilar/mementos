import { createMementosClient, ApiError } from "@mementos/client";

const origin =
  typeof window !== "undefined" && window.location.origin.startsWith("http")
    ? window.location.origin
    : "http://127.0.0.1:8787";

export function getCsrf(): string | undefined {
  return typeof window !== "undefined"
    ? (localStorage.getItem("mementos:csrf") ?? undefined)
    : undefined;
}

export function setCsrf(token: string | undefined): void {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem("mementos:csrf", token);
  else localStorage.removeItem("mementos:csrf");
  api.setCsrfToken(token);
}

export const api = createMementosClient({ baseUrl: origin, csrfToken: getCsrf() });

export { ApiError };
