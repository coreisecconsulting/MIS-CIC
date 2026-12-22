import { createMiddleware } from "hono/factory";
import { ForbiddenError } from "../../kernel/app-error";
import type { HttpEnv } from "./http-env";

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Menolak penulisan yang dikirim dari situs lain (CSRF). */
export const sameOrigin = createMiddleware<HttpEnv>(async (c, next) => {
  if (!READ_METHODS.has(c.req.method)) {
    const site = c.req.header("Sec-Fetch-Site");
    const allowed = site
      ? site === "same-origin"
      : c.req.header("Origin") === new URL(c.req.url).origin;
    if (!allowed) throw new ForbiddenError("Permintaan ini tidak berasal dari aplikasi.");
  }
  await next();
});
