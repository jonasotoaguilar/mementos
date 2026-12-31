export const CACHE_KEY = "mementos:cache";
export function isLocalCacheEnabled(): boolean {
  try {
    return localStorage.getItem(CACHE_KEY) !== "off";
  } catch {
    return true;
  }
}
export function setLocalCacheEnabled(enabled: boolean): void {
  try {
    if (enabled) localStorage.setItem(CACHE_KEY, "on");
    else {
      localStorage.setItem(CACHE_KEY, "off");
      clearLocalDrafts();
    }
    window.dispatchEvent(new Event("mementos:cache-prefs"));
  } catch {}
}
export function clearLocalDrafts(): number {
  let n = 0;
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("mementos:draft:"));
    keys.forEach((k) => {
      localStorage.removeItem(k);
      n++;
    });
  } catch {}
  return n;
}
