import { createMiddleware } from "hono/factory";
import type { HttpEnv } from "./http-env";

/** Header untuk response Worker. File statis memakai apps/web/public/_headers. */
export const securityHeaders = createMiddleware<HttpEnv>(async (c, next) => {
  await next();
  // Bawaan aman: response API tidak pernah di-cache kecuali route menyatakan lain.
  if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  c.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  // Hanya development. Bukan pembatas akses: halamannya tetap bisa dibuka siapa pun.
  if (c.env.APP_ENV === "development") c.header("X-Robots-Tag", "noindex");
});
