export interface AuthBootstrapClient {
  me(): Promise<{ csrfToken?: string }>;
  config(): Promise<{ devAuth: boolean; userExists: boolean }>;
  devLogin(): Promise<{ csrfToken: string }>;
}

export type InitialAuthDecision = "session" | "dev" | "signed-out";

/**
 * Initial-auth decision used on mount:
 * 1. an existing session (/auth/me) wins;
 * 2. otherwise, when the server advertises dev auth, dev-login as the test user;
 * 3. otherwise fall back to the sign-in screen.
 * Any failure along the dev path also falls back to sign-in.
 */
export async function resolveInitialAuth(
  client: AuthBootstrapClient,
  setCsrf: (token: string | undefined) => void,
): Promise<InitialAuthDecision> {
  try {
    const info = await client.me();
    if (info?.csrfToken) setCsrf(info.csrfToken);
    return "session";
  } catch {
    // No session — try the opt-in dev bootstrap.
  }
  try {
    const config = await client.config();
    if (!config.devAuth) return "signed-out";
    const info = await client.devLogin();
    setCsrf(info.csrfToken);
    return "dev";
  } catch {
    return "signed-out";
  }
}

/** Pure decision core, usable without any I/O. */
export function initialAuthStep(input: {
  meOk: boolean;
  devAuth?: boolean;
}): "signed-in" | "dev-login" | "signed-out" {
  if (input.meOk) return "signed-in";
  return input.devAuth ? "dev-login" : "signed-out";
}
