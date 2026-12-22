import type { DatabaseProbe } from "./ports";

export type Health<Environment extends string> = {
  status: "ok" | "degraded";
  environment: Environment;
  version: string;
  checks: { database: "ok" | "failed" };
};

type Dependencies<Environment extends string> = {
  database: DatabaseProbe;
  environment: Environment;
  version: string;
};

export function createCheckHealth<Environment extends string>(deps: Dependencies<Environment>) {
  return async (): Promise<Health<Environment>> => {
    const database = await deps.database.ping().then(
      () => "ok" as const,
      () => "failed" as const,
    );
    return {
      status: database === "ok" ? "ok" : "degraded",
      environment: deps.environment,
      version: deps.version,
      checks: { database },
    };
  };
}
