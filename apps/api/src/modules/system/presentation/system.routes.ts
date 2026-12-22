import type { HealthResponse } from "@cic/contracts";
import { Hono } from "hono";
import type { HttpEnv } from "../../../platform/http/http-env";

export type SystemServices = {
  checkHealth: () => Promise<HealthResponse["data"]>;
};

export function createSystemRoutes(services: (env: Env) => SystemServices): Hono<HttpEnv> {
  return new Hono<HttpEnv>().get("/health", async (c) => {
    const health = await services(c.env).checkHealth();
    const body: HealthResponse = { data: health };
    return c.json(body, health.status === "ok" ? 200 : 503);
  });
}
