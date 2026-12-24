import { z } from "zod";

/** Kode error publik. Daftar dan status HTTP-nya ada di docs/05-development/CODING_STANDARDS.md. */
export const errorCodeSchema = z.enum([
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "STALE_VERSION",
  "ACTOR_MISMATCH",
  "PAYLOAD_TOO_LARGE",
  "BUSINESS_RULE",
  "RATE_LIMITED",
  "EXTERNAL_SERVICE",
  "INTERNAL",
]);

export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const errorResponseSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
    fields: z.record(z.string(), z.string()).optional(),
    requestId: z.string(),
  }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
