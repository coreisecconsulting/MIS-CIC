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
  "GET /api/v1/public/registration",
  // Kosong di production sampai Q-04 diputuskan. Lingkup LP-02B dari pemilik proyek, 30 Desember 2026.
  "GET /api/v1/public/landing/consultants",
  // Nama layanan dari Master Layanan. Disetujui pemilik proyek 2 Januari 2027 (Sprint A).
  "GET /api/v1/public/landing/services",
  "POST /api/v1/public/members",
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
 * Satu-satunya route setelah login yang tidak menyebut pengguna yang membuka layarnya. Alasan setiap
 * pengecualian ada di docs/03-security/SECURITY_ARCHITECTURE.md. Data pribadi atau data yang dijaga
 * izin tidak pernah boleh masuk ke sini.
 */
const UNBOUND = [
  "GET /api/v1/me",
  "GET /api/v1/regions/provinces",
  "GET /api/v1/regions/cities",
].sort();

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

const call = (app: App, route: string, headers: Record<string, string> = {}, bindings = env) => {
  const [method = "GET", path = "/"] = route.split(" ");
  return app.request(
    path.replace(/:\w+/g, "contoh"),
    { method, headers: { "Sec-Fetch-Site": "same-origin", ...headers } },
    bindings,
  );
};

/** D1 yang gagal bila disentuh: penolakan harus terjadi sebelum data apa pun dibaca. */
const untouchable = new Proxy({} as D1Database, {
  get(_, name) {
    throw new Error(`D1 disentuh lewat ${String(name)}`);
  },
});

/** Route yang tetap berjalan, atau sempat membaca D1, walau pembukanya tidak disebut atau berbeda. */
async function unboundRoutes(app: App, memberApp: App): Promise<string[]> {
  const found = new Set<string>();
  for (const route of routesOf(app)) {
    if (PUBLIC.has(route)) continue;
    const attempts: [headers: Record<string, string>, code: string][] = [
      // Pembacaan tanpa penanda hanya datang dari tab versi lama; lihat same-actor.ts.
      [{}, route.startsWith("GET ") ? "CONFLICT" : "ACTOR_MISMATCH"],
      [{ [EXPECTED_ACTOR_HEADER]: "orang-lain" }, "ACTOR_MISMATCH"],
    ];
    for (const [headers, code] of attempts) {
      const target = route.split(" ")[1]?.startsWith("/api/v1/portal/") ? memberApp : app;
      const response = await call(target, route, headers, { ...env, DB: untouchable });
      const body = (await response.json().catch(() => null)) as { error?: { code: string } } | null;
      if (response.status !== 409 || body?.error?.code !== code) found.add(route);
    }
  }
  return [...found].sort();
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
 * Membuktikan penjagaannya terpasang di setiap route baca dan tulis, bukan bahwa seluruh fiturnya
 * aman: layar tetap harus membaca lewat `usePrivateRead` dan menulis lewat `useGuardedWrite`, dan hak
 * aksesnya punya test sendiri.
 */
describe("setiap pembacaan dan penulisan terikat pada pengguna yang membuka layarnya", () => {
  const permissions = new Map(permissionSchema.options.map((name) => [name, "all"] as const));
  const powerful = () =>
    createApp({ resolveActor: async () => ({ userId: "u", name: "Semua izin", permissions }) });
  const memberApp = createApp({
    resolveActor: async () => ({
      userId: "u",
      name: "Member",
      realm: "member",
      permissions: new Map([
        ["portal.profile", "own"],
        ["portal.requests", "own"],
      ]),
    }),
  });

  it("tanpa pengecualian, selain route publik dan daftar tertutup di atas", async () => {
    expect(await unboundRoutes(powerful(), memberApp)).toEqual(UNBOUND);
    expect([...PUBLIC].filter((route) => !route.startsWith("GET "))).toEqual([
      "POST /api/v1/public/members",
      "POST /auth/local",
      "POST /auth/logout",
    ]);
  });

  it("route baru yang lupa memasangnya ketahuan, apa pun metodenya", async () => {
    const app = powerful();
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"])
      app.on(method, "/api/v1/invoices/:id", (c) => c.json({ data: "tersimpan" }));
    app.post("/api/v1/invoices", sameActor, (c) => c.json({ data: "tersimpan" }));
    app.get("/api/v1/invoices", sameActor, (c) => c.json({ data: "terbaca" }));
    const forgotten = ["DELETE", "GET", "PATCH", "POST", "PUT"].map(
      (method) => `${method} /api/v1/invoices/:id`,
    );
    expect(await unboundRoutes(app, memberApp)).toEqual([...forgotten, ...UNBOUND].sort());
  });

  it("route yang memeriksa sesudah membaca D1 juga ketahuan", async () => {
    const app = powerful();
    app.get(
      "/api/v1/invoices",
      async (c, next) => {
        await c.env.DB.prepare("SELECT 1").first();
        await next();
      },
      sameActor,
      (c) => c.json({ data: "terbaca" }),
    );
    expect(await unboundRoutes(app, memberApp)).toContain("GET /api/v1/invoices");
  });

  it("hak akses diperiksa lebih dulu: penanda yang cocok tidak membuka apa pun", async () => {
    const powerless = createApp({
      resolveActor: async () => ({ userId: "u", name: "Tanpa izin", permissions: new Map() }),
    });
    for (const route of protectedRoutes.filter((name) => !ANY_SIGNED_IN.has(name)))
      for (const sender of ["u", "orang-lain"])
        expect((await call(powerless, route, { [EXPECTED_ACTOR_HEADER]: sender })).status).toBe(
          403,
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

describe("pemisahan realm", () => {
  const permissions = new Map(permissionSchema.options.map((name) => [name, "all"] as const));
  const forRealm = (realm: "internal" | "member") =>
    createApp({
      resolveActor: async () => ({ userId: "u", name: "Fixture", realm, permissions }),
    });

  it.each(
    protectedRoutes.filter(
      (route) => !ANY_SIGNED_IN.has(route) && !route.split(" ")[1]?.startsWith("/api/v1/portal/"),
    ),
  )("%s menolak member sebelum membaca data meskipun punya izin", async (route) => {
    const response = await call(
      forRealm("member"),
      route,
      { [EXPECTED_ACTOR_HEADER]: "u" },
      { ...env, DB: untouchable },
    );
    expect(response.status).toBe(403);
  });

  it("membatasi route portal pada member dan mempertahankan actor binding", async () => {
    for (const realm of ["internal", "member"] as const) {
      const app = forRealm(realm);
      app.get("/api/v1/portal/contoh", sameActor, (c) => c.json({ data: "contoh" }));
      const route = "GET /api/v1/portal/contoh";
      expect((await call(app, route, { [EXPECTED_ACTOR_HEADER]: "u" })).status).toBe(
        realm === "member" ? 200 : 403,
      );
      expect((await call(app, route, { [EXPECTED_ACTOR_HEADER]: "sebelumnya" })).status).toBe(
        realm === "member" ? 409 : 403,
      );
    }
  });
});
