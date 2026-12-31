import { z } from "zod";

const ENCODING = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Generate a lexicographically sortable ULID (26 chars, Crockford base32). */
export function ulid(now: number = Date.now(), random: () => number = Math.random): string {
  let time = "";
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = ENCODING[t % 32]! + time;
    t = Math.floor(t / 32);
  }
  let rand = "";
  for (let i = 0; i < 16; i++) {
    rand += ENCODING[Math.floor(random() * 32)]!;
  }
  return time + rand;
}

export const idSchema = z.string().min(1).max(64);
export const ulidSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, "Must be a ULID");
export const isoTimestampSchema = z.string().min(10).max(40);
export const expectedRevisionSchema = z.number().int().min(1);
export const idempotencyKeySchema = z.string().min(8).max(128);

export const okSchema = z.object({ ok: z.literal(true) });
export type Ok = z.infer<typeof okSchema>;

export const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fields: z.record(z.string(), z.array(z.string())).optional(),
    current: z.unknown().optional(),
    requestId: z.string().optional(),
  }),
});
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;

export const ERROR_CODES = [
  "bad_request",
  "validation_error",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "revision_conflict",
  "already_exists",
  "too_large",
  "unsupported_media_type",
  "rate_limited",
  "confirm_required",
  "publication_blocked",
  "unavailable",
  "internal_error",
] as const;
export const errorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/** Query-string boolean: "true"/"1" → true, "false"/"0" → false (z.coerce.boolean would treat "false" as true). */
export const queryBoolean = z.preprocess((value) => {
  if (typeof value === "string") return value === "true" || value === "1";
  return value;
}, z.boolean());

export const paginationQuerySchema = z.object({
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export function paginatedSchema<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}

export const listQueryBase = paginationQuerySchema.extend({
  search: z.string().max(500).optional(),
});

/** Strip undefined keys for exactOptionalPropertyTypes-friendly objects. */
export function compact<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}
