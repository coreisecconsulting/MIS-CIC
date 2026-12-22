import { z } from "zod";

const schema = z.object({
  APP_ENV: z.enum(["local", "development", "production"]),
  APP_VERSION: z.string().min(1),
});

export type AppConfig = {
  environment: z.infer<typeof schema>["APP_ENV"];
  version: string;
};

/** Gagal dengan nama variabel saja, supaya nilai secret tidak pernah masuk log. */
export function loadConfig(env: unknown): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Konfigurasi tidak valid: ${names}`);
  }
  return { environment: parsed.data.APP_ENV, version: parsed.data.APP_VERSION };
}
