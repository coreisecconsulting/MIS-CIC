import { Hono } from "hono";
import { systemServices } from "./composition-root";
import { createSystemRoutes } from "./modules/system/presentation/system.routes";
import { accessLog } from "./platform/http/access-log";
import { handleError, handleNotFound } from "./platform/http/error-handler";
import type { HttpEnv } from "./platform/http/http-env";
import { requestId } from "./platform/http/request-id";
import { securityHeaders } from "./platform/http/security-headers";

export function createApp(): Hono<HttpEnv> {
  const app = new Hono<HttpEnv>();

  app.use(requestId, accessLog, securityHeaders);
  app.onError(handleError);
  app.notFound(handleNotFound);

  app.route("/api/v1", createSystemRoutes(systemServices));

  return app;
}
