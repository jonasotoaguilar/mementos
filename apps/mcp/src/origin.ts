/** Returns true when the Origin header is allowed (loopback-only by default). */
export function isOriginAllowed(
  origin: string | undefined,
  allowlistEnv = process.env.MEMENTOS_MCP_ORIGINS,
): boolean {
  if (!origin) return true; // non-browser local clients (stdio/curl) send no Origin
  const allowed = (allowlistEnv ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.includes(origin)) return true;
  try {
    const url = new URL(origin);
    if (allowed.length === 0) {
      return ["127.0.0.1", "localhost", "[::1]", "::1"].includes(url.hostname);
    }
    return false;
  } catch {
    return false;
  }
}
