import { z } from "zod";

export const healthResponseSchema = z.object({
  data: z.object({
    status: z.enum(["ok", "degraded"]),
    environment: z.enum(["local", "development", "production"]),
    version: z.string(),
    checks: z.object({ database: z.enum(["ok", "failed"]) }),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
