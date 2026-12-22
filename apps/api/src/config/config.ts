import { z } from "zod";

const schema = z
  .object({
    APP_ENV: z.enum(["local", "development", "production"]),
    APP_VERSION: z.string().min(1),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  })
  .refine((env) => !env.GOOGLE_CLIENT_ID === !env.GOOGLE_CLIENT_SECRET, {
    path: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  });

export type AppConfig = {
  environment: z.infer<typeof schema>["APP_ENV"];
  version: string;
  google: { clientId: string; clientSecret: string } | null;
};

/** Gagal dengan nama variabel saja, supaya nilai secret tidak pernah masuk log. */
export function loadConfig(env: unknown): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Konfigurasi tidak valid: ${names}`);
  }
  const { APP_ENV, APP_VERSION, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = parsed.data;
  return {
    environment: APP_ENV,
    version: APP_VERSION,
    google:
      GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
        ? { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET }
        : null,
  };
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Alamat ikut diperiksa, supaya salah konfigurasi saat deploy tidak membuka login lokal. */
export const isLocalRequest = (config: AppConfig, request: Request): boolean =>
  config.environment === "local" && LOCAL_HOSTS.has(new URL(request.url).hostname);
