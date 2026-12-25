import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER, permissionSchema } from "@cic/contracts";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { sameActor } from "../src/platform/http/same-actor";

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

/**
 * Middleware di `app.ts`: empat untuk semua alamat, lalu `authenticate`. Hono mencatat `app.use` dan
 * `app.all` dengan cara yang sama, jadi hanya daftar persis inilah yang bisa membedakannya.
 */
const MIDDLEWARE = ["/*", "/*", "/*", "/*", "/api/v1/*"];
const allMethodPaths = (app: App) =>
  app.routes.filter(({ method }) => method === "ALL").map(({ path }) => path);

type App = ReturnType<typeof createApp>;
const routesOf = (app: App) => [
  ...new Set(
    app.routes
      .filter((route) => route.method !== "ALL")
      .map((route) => `${route.method} ${route.path}`),
  ),
];
const routes = routesOf(createApp());
const protectedRoutes = routes.filter((route) => !PUBLIC.has(route));

const call = (app: App, route: string, headers: Record<string, string> = {}) => {
  const [method = "GET", path = "/"] = route.split(" ");
  return app.request(
    path.replace(/:\w+/g, "contoh"),
    { method, headers: { "Sec-Fetch-Site": "same-origin", ...headers } },
    env,
  );
};

/** Penulisan yang dijalankan walau tidak menyebut, atau salah menyebut, siapa pengirimnya. */
async function unboundWrites(app: App): Promise<string[]> {
  const found: string[] = [];
  for (const route of routesOf(app)) {
    if (PUBLIC.has(route) || /^(GET|HEAD|OPTIONS) /.test(route)) continue;
    const headers: Record<string, string>[] = [{}, { [EXPECTED_ACTOR_HEADER]: "orang-lain" }];
    for (const extra of headers) {
      const response = await call(app, route, extra);
      const body = (await response.json().catch(() => null)) as { error?: { code: string } } | null;
      if (response.status !== 409 || body?.error?.code !== "ACTOR_MISMATCH") found.push(route);
    }
  }
  return [...new Set(found)].sort();
}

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

/**
 * Membuktikan penjagaannya terpasang di setiap route tulis, bukan bahwa seluruh fiturnya aman:
 * layar tetap harus menulis lewat `useGuardedWrite`, dan hak aksesnya punya test sendiri.
 */
describe("setiap penulisan terikat pada pengguna yang membuka layarnya", () => {
  const permissions = new Map(permissionSchema.options.map((name) => [name, "all"] as const));
  const powerful = () =>
    createApp({ resolveActor: async () => ({ userId: "u", name: "Semua izin", permissions }) });

  it("tanpa pengecualian, selain route publik untuk masuk dan keluar", async () => {
    expect(await unboundWrites(powerful())).toEqual([]);
    expect([...PUBLIC].filter((route) => !route.startsWith("GET "))).toEqual([
      "POST /auth/local",
      "POST /auth/logout",
    ]);
  });

  it("route baru yang lupa memasangnya ketahuan, apa pun metodenya", async () => {
    const app = powerful();
    for (const method of ["POST", "PUT", "PATCH", "DELETE"])
      app.on(method, "/api/v1/invoices/:id", (c) => c.json({ data: "tersimpan" }));
    app.post("/api/v1/invoices", sameActor, (c) => c.json({ data: "tersimpan" }));
    expect(await unboundWrites(app)).toEqual(
      ["DELETE", "PATCH", "POST", "PUT"].map((method) => `${method} /api/v1/invoices/:id`),
    );
  });

  it("tidak ada route yang menerima semua metode, karena akan lolos dari pemeriksaan ini", () => {
    expect(allMethodPaths(createApp())).toEqual(MIDDLEWARE);
  });

  it.each(["/api/v1/invoices", "/api/v1/invoices/*", "/api/v1/*"])(
    "`app.all` baru di %s ketahuan, juga yang memakai tanda bintang",
    (path) => {
      const app = createApp();
      app.all(path, (c) => c.json({ data: "tersimpan" }));
      expect(allMethodPaths(app)).not.toEqual(MIDDLEWARE);
    },
  );
});
