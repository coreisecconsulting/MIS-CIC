import { createMiddleware } from "hono/factory";
import { routePath } from "hono/route";
import { log } from "../logging/logger";
import type { HttpEnv } from "./http-env";

/** Mencatat pola route, bukan URL asli, karena URL bisa memuat ID atau kata pencarian. */
export const accessLog = createMiddleware<HttpEnv>(async (c, next) => {
  const startedAt = Date.now();
  await next();
  log("info", "http.request", {
    requestId: c.get("requestId"),
    method: c.req.method,
    route: routePath(c, -1),
    status: c.res.status,
    durationMs: Date.now() - startedAt,
  });
});
