import type { ErrorCode } from "@mementos/contracts";

export class DomainError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fields: Record<string, string[]> | undefined;
  readonly current: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    options?: { fields?: Record<string, string[]>; status?: number; current?: unknown },
  ) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.fields = options?.fields;
    this.current = options?.current;
    this.status = options?.status ?? statusFor(code);
  }
}

const STATUS_BY_CODE: Partial<Record<ErrorCode, number>> = {
  bad_request: 400,
  validation_error: 422,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  revision_conflict: 409,
  already_exists: 409,
  too_large: 413,
  unsupported_media_type: 415,
  rate_limited: 429,
  confirm_required: 428,
  publication_blocked: 422,
  unavailable: 503,
  internal_error: 500,
};

export function statusFor(code: ErrorCode): number {
  return STATUS_BY_CODE[code] ?? 500;
}

export function notFound(entity: string, id?: string): DomainError {
  return new DomainError(
    "not_found",
    id ? `${entity} ${id} was not found` : `${entity} was not found`,
  );
}

export function validation(message: string, fields?: Record<string, string[]>): DomainError {
  return new DomainError("validation_error", message, fields ? { fields } : undefined);
}
