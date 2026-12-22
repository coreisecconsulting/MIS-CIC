import { loadConfig } from "./config/config";
import { createCheckHealth } from "./modules/system/application/check-health";
import { D1DatabaseProbe } from "./modules/system/infrastructure/d1-database-probe";
import type { SystemServices } from "./modules/system/presentation/system.routes";

/** Merakit use case dengan implementasinya. Dipanggil per request karena `env` datang per request. */
export function systemServices(env: Env): SystemServices {
  const config = loadConfig(env);
  return {
    checkHealth: createCheckHealth({
      database: new D1DatabaseProbe(env.DB),
      environment: config.environment,
      version: config.version,
    }),
  };
}
