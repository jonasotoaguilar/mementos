import { createHash, randomBytes } from "node:crypto";

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret?: string;
  redirectUri: string;
  authBaseUrl?: string;
  tokenBaseUrl?: string;
  scope?: string;
}

export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(48).toString("base64url");
  return { verifier, challenge: pkceChallenge(verifier) };
}

/** Build a desktop-CLI OAuth URL with PKCE S256 and a loopback redirect (private-network compatible; no public inbound). */
export function createGoogleAuthUrl(
  config: GoogleOAuthConfig,
  codeChallenge: string,
  state: string,
): string {
  const base = config.authBaseUrl ?? "https://accounts.google.com/o/oauth2/v2/auth";
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: config.scope ?? "https://www.googleapis.com/auth/calendar.events",
    access_type: "offline",
    prompt: "consent",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    state,
  });
  return `${base}?${params.toString()}`;
}

export interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export async function exchangeGoogleCode(
  config: GoogleOAuthConfig,
  input: { code: string; codeVerifier: string },
  fetchImpl: typeof fetch = fetch,
): Promise<{ accessToken: string; refreshToken: string | null; expiresIn: number | null }> {
  const url = config.tokenBaseUrl ?? "https://oauth2.googleapis.com/token";
  const body = new URLSearchParams({
    code: input.code,
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    grant_type: "authorization_code",
    code_verifier: input.codeVerifier,
  });
  if (config.clientSecret) body.set("client_secret", config.clientSecret);
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const data = (await response.json()) as GoogleTokenResponse;
  if (!response.ok || !data.access_token) {
    throw new Error(
      `Google token exchange failed: ${data.error ?? response.status} ${data.error_description ?? ""}`.trim(),
    );
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresIn: data.expires_in ?? null,
  };
}
