import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import type { Actor } from "../src/kernel/actor";

const admin: Actor = {
  userId: "admin",
  name: "Admin Uji",
  permissions: new Map([
    ["consultants.manage", "all"],
    ["consultants.export", "all"],
  ]),
};

const routes = [
  ["/import", { dryRun: true, rows: [] }],
  ["/import", { dryRun: false, rows: [] }],
  ["/export", {}],
] as const;

function request(
  environment: string | undefined,
  route: string,
  body: unknown,
  { actor = admin as Actor | null, sender = admin.userId } = {},
) {
  const onDatabaseAccess = vi.fn(() => {
    throw new Error("Endpoint tertutup tidak boleh mengakses database.");
  });
  const response = createApp({ resolveActor: async () => actor }).request(
    `/api/v1/consultants${route}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        [EXPECTED_ACTOR_HEADER]: sender,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
    { ...env, APP_ENV: environment, DB: new Proxy(env.DB, { get: onDatabaseAccess }) } as Env,
  );
  return { response, onDatabaseAccess };
}

describe("operasi massal konsultan", () => {
  it.each(["production", undefined, "", "staging", "DEVELOPMENT"])(
    "preview, commit dan ekspor tertutup untuk Super Admin saat APP_ENV=%s",
    async (environment) => {
      for (const [route, body] of routes) {
        const sent = request(environment, route, body);
        const response = await sent.response;
        expect(response.status).toBe(403);
        expect(await response.json()).toMatchObject({
          error: { code: "FORBIDDEN", message: expect.stringContaining("massal konsultan") },
        });
        expect(sent.onDatabaseAccess).not.toHaveBeenCalled();
      }
    },
  );

  it.each(["local", "development"])("validasi JSON tetap dicapai pada %s", async (environment) => {
    for (const route of ["/import", "/export"]) {
      const { response } = request(environment, route, '{"rusak":');
      expect((await response).status).toBe(400);
    }
  });

  it("autentikasi, izin, dan pengirim tetap diperiksa sebelum pagar production", async () => {
    for (const [route, body] of routes) {
      for (const [options, status] of [
        [{ actor: null }, 401],
        [{ actor: { ...admin, permissions: new Map() } }, 403],
        [{ sender: "pengguna-lain" }, 409],
      ] as const) {
        const sent = request("production", route, body, options);
        expect((await sent.response).status).toBe(status);
        expect(sent.onDatabaseAccess).not.toHaveBeenCalled();
      }
    }
  });
});
