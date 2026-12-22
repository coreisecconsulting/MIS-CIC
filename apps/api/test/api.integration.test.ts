import { env } from "cloudflare:workers";
import { errorResponseSchema, healthResponseSchema } from "@cic/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { BusinessRuleError, ValidationError } from "../src/kernel/app-error";
import { admin } from "./fixtures";

afterEach(() => vi.restoreAllMocks());

const request = (path: string, app = createApp()) => app.request(path, {}, env);

describe("GET /api/v1/health", () => {
  it("menjawab sesuai kontrak dan membaca D1", async () => {
    const response = await request("/api/v1/health");
    expect(response.status).toBe(200);
    expect(healthResponseSchema.parse(await response.json()).data).toMatchObject({
      status: "ok",
      environment: "local",
      checks: { database: "ok" },
    });
  });

  it("menjawab 503 bila D1 gagal", async () => {
    vi.spyOn(env.DB, "prepare").mockImplementation(() => {
      throw new Error("D1 mati");
    });
    expect((await request("/api/v1/health")).status).toBe(503);
  });
});

describe("response standar", () => {
  it("memasang header keamanan dan melarang cache", async () => {
    const { headers } = await request("/api/v1/health");
    expect(headers.get("Cache-Control")).toBe("no-store");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(headers.get("X-Request-Id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("menjawab 401 sebelum login, lalu 404 dalam bentuk error standar", async () => {
    expect((await request("/api/v1/tidak-ada")).status).toBe(401);
    const response = await request(
      "/api/v1/tidak-ada",
      createApp({ resolveActor: async () => admin }),
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const { error } = errorResponseSchema.parse(await response.json());
    expect(error.code).toBe("NOT_FOUND");
    expect(error.requestId).toBe(response.headers.get("X-Request-Id"));
  });

  it("memetakan error aplikasi ke status dan field", async () => {
    const app = createApp();
    app.get("/validasi", () => {
      throw new ValidationError({ name: "Wajib diisi" });
    });
    app.get("/aturan", () => {
      throw new BusinessRuleError("Tahap belum selesai.");
    });

    const invalid = await request("/validasi", app);
    expect(invalid.status).toBe(400);
    expect(errorResponseSchema.parse(await invalid.json()).error.fields).toEqual({
      name: "Wajib diisi",
    });
    expect((await request("/aturan", app)).status).toBe(422);
  });

  it("tidak membocorkan detail error yang tidak terduga", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createApp();
    app.get("/rusak", () => {
      throw new Error("SQLITE detail rahasia");
    });
    const response = await request("/rusak", app);
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("rahasia");
    expect(consoleError).toHaveBeenCalledOnce();
  });
});
