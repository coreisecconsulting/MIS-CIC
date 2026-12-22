import { createMiddleware } from "hono/factory";
import { uuidV7 } from "../../kernel/uuid-v7";
import type { HttpEnv } from "./http-env";

export const requestId = createMiddleware<HttpEnv>(async (c, next) => {
  const id = uuidV7();
  c.set("requestId", id);
  await next();
  c.header("X-Request-Id", id);
});
