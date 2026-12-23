import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

/**
 * Memeriksa semua route secara otomatis, termasuk yang ditambahkan nanti.
 * Menambah isi kedua daftar ini berarti membuka akses, jadi harus disetujui pemilik proyek.
 */
const PUBLIC = new Set([
  "GET /api/v1/health",
  "GET /auth/options",
  "GET /auth/google/start",
  "GET /auth/google/callback",
  "POST /auth/local",
  "POST /auth/logout",
]);
const ANY_SIGNED_IN = new Set([
  "GET /api/v1/me",
  // X2 membatasi sesi berdasarkan pemilik di server, tanpa izin peran.
  "GET /api/v1/me/sessions",
  "DELETE /api/v1/me/sessions/:id",
  "DELETE /api/v1/me/sessions",
  // Data acuan wilayah: hanya baca, tanpa data pribadi. Disetujui pemilik proyek 23 Desember 2026;
  // syaratnya di docs/03-security/AUTHORIZATION_MATRIX.md.
  "GET /api/v1/regions/provinces",
  "GET /api/v1/regions/cities",
]);

const routes = createApp()
  .routes.filter((route) => route.method !== "ALL")
  .map((route) => `${route.method} ${route.path}`);
const protectedRoutes = [...new Set(routes)].filter((route) => !PUBLIC.has(route));

const call = (app: ReturnType<typeof createApp>, route: string) => {
  const [method = "GET", path = "/"] = route.split(" ");
  return app.request(
    path.replace(/:\w+/g, "contoh"),
    { method, headers: { "Sec-Fetch-Site": "same-origin" } },
    env,
  );
};

describe("setiap route", () => {
  const signedOut = createApp({ resolveActor: async () => null });
  const noPermission = createApp({
    resolveActor: async () => ({ userId: "u", name: "Tanpa izin", permissions: new Map() }),
  });

  it.each(protectedRoutes)("%s menolak yang belum login", async (route) => {
    expect((await call(signedOut, route)).status).toBe(401);
  });

  it.each(protectedRoutes.filter((route) => !ANY_SIGNED_IN.has(route)))(
    "%s menolak yang tidak punya izin",
    async (route) => {
      expect((await call(noPermission, route)).status).toBe(403);
    },
  );
});
