import { ApiError } from "./api.js";

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = error.fields
      ? ` (${Object.entries(error.fields)
          .map(([key, values]) => `${key}: ${values.join(", ")}`)
          .join("; ")})`
      : "";
    return `${error.message}${fields}`;
  }
  return error instanceof Error ? error.message : String(error);
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
