import type { ErrorCode } from "@cic/contracts";

/** Error yang aman ditampilkan ke pengguna. Pesan memakai Bahasa Indonesia. */
export abstract class AppError extends Error {
  abstract readonly code: ErrorCode;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  readonly code = "VALIDATION_FAILED";

  constructor(
    readonly fields: Record<string, string>,
    message = "Periksa kembali isian yang ditandai.",
  ) {
    super(message);
  }
}

export class UnauthenticatedError extends AppError {
  readonly code = "UNAUTHENTICATED";
}

export class ForbiddenError extends AppError {
  readonly code = "FORBIDDEN";
}

/** Dipakai juga untuk data di luar scope, supaya keberadaannya tidak bocor. */
export class NotFoundError extends AppError {
  readonly code = "NOT_FOUND";
}

export class ConflictError extends AppError {
  readonly code = "CONFLICT";
}

/**
 * Penulisan dikirim atas nama pengguna lain daripada yang sedang masuk. Kodenya sendiri, supaya
 * layar tidak membuang isian karena konflik biasa.
 */
export class ActorMismatchError extends AppError {
  readonly code = "ACTOR_MISMATCH";
}

export class StaleVersionError extends AppError {
  readonly code = "STALE_VERSION";

  constructor(options?: ErrorOptions) {
    super("Data ini sudah diubah orang lain. Muat ulang, lalu coba lagi.", options);
  }
}

export class BusinessRuleError extends AppError {
  readonly code = "BUSINESS_RULE";
}

export class PayloadTooLargeError extends AppError {
  readonly code = "PAYLOAD_TOO_LARGE";
}

export class RateLimitedError extends AppError {
  readonly code = "RATE_LIMITED";
}

export class ExternalServiceError extends AppError {
  readonly code = "EXTERNAL_SERVICE";
}
