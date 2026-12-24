import type { ErrorCode, ErrorResponse } from "@cic/contracts";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { AppError, NotFoundError, ValidationError } from "../../kernel/app-error";
import { log } from "../logging/logger";
import type { HttpEnv } from "./http-env";

const STATUS: Record<ErrorCode, ContentfulStatusCode> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  STALE_VERSION: 409,
  ACTOR_MISMATCH: 409,
  PAYLOAD_TOO_LARGE: 413,
  BUSINESS_RULE: 422,
  RATE_LIMITED: 429,
  EXTERNAL_SERVICE: 502,
  INTERNAL: 500,
};

/** Satu-satunya tempat error diubah menjadi response HTTP. */
export function handleError(error: Error, c: Context<HttpEnv>): Response {
  const requestId = c.get("requestId");

  if (error instanceof AppError) {
    if (error.code === "FORBIDDEN" || error.code === "UNAUTHENTICATED") {
      log("warn", "http.denied", { requestId, code: error.code });
    }
    const body: ErrorResponse = {
      error: {
        code: error.code,
        message: error.message,
        ...(error instanceof ValidationError ? { fields: error.fields } : {}),
        requestId,
      },
    };
    return c.json(body, STATUS[error.code]);
  }

  log("error", "http.unhandled", {
    requestId,
    errorName: error.name,
    errorMessage: error.message,
    stack: error.stack,
  });
  const body: ErrorResponse = {
    error: {
      code: "INTERNAL",
      message: "Terjadi kesalahan di server. Coba lagi, dan sebutkan kode ini bila berulang.",
      requestId,
    },
  };
  return c.json(body, STATUS.INTERNAL);
}

export function handleNotFound(c: Context<HttpEnv>): Response {
  return handleError(new NotFoundError("Alamat yang diminta tidak ditemukan."), c);
}
