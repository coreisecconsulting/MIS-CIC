import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER, loginOptionsSchema, meResponseSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { authServices } from "../src/composition-root";
import type { GoogleProfile } from "../src/modules/identity/application/ports";
import { addUser, clearIdentity } from "./fixtures";

let profile: GoogleProfile | Error;

const app = createApp({
  authServices: (bindings, request) => ({
    ...authServices(bindings, request),
    google: {
      authorizationUrl: async ({ state }) => `https://google.test/?state=${state}`,
      fetchProfile: async () => {
        if (profile instanceof Error) throw profile;
        return profile;
      },
    },
  }),
});

const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
const call = (path: string, init: RequestInit = {}) =>
  app.request(
    `http://localhost${path}`,
    { ...init, headers: { "Sec-Fetch-Site": "same-origin", ...init.headers } },
    env,
  );

async function loginAs(next: GoogleProfile | Error) {
  profile = next;
  const start = await call("/auth/google/start");
  const state = new URL(start.headers.get("Location") ?? "").searchParams.get("state");
  return call(`/auth/google/callback?code=kode&state=${state}`, {
    headers: { Cookie: cookiesOf(start), "User-Agent": "Mozilla/5.0 (Android 14) Chrome/123.0" },
  });
}
const me = (cookie: string) => call("/api/v1/me", { headers: { Cookie: cookie } });

beforeEach(async () => {
  await clearIdentity();
  await addUser({ id: "ana", roles: ["role-super-admin"] });
});

const ana = { sub: "g-ana", email: "Ana@contoh.test" };

describe("login Google", () => {
  it("membuat sesi untuk akun terdaftar, lengkap dengan izinnya", async () => {
    const response = await loginAs(ana);
    expect(response.headers.get("Location")).toBe("/app");
    const cookie = response.headers.getSetCookie().find((value) => value.includes("session"));
    expect(cookie).toMatch(/^__Host-cic_session=.+HttpOnly.+Secure.+SameSite=Lax/);

    const devices = await call("/api/v1/me/sessions", { headers: { Cookie: cookiesOf(response) } });
    expect(await devices.json()).toMatchObject({
      data: [{ current: true, browser: "Chrome", os: "Android" }],
    });
    const { data } = meResponseSchema.parse(await (await me(cookiesOf(response))).json());
    expect(data).toEqual({
      id: "ana",
      name: "Nama ana",
      permissions: expect.arrayContaining(["users.manage", "master-data.manage"]),
      scopes: expect.objectContaining({ "users.manage": "all", "consultants.manage": "all" }),
      ownPermissions: [],
    });
  });

  it("tidak menyimpan token asli di database", async () => {
    const cookies = cookiesOf(await loginAs(ana));
    const row = await env.DB.prepare("SELECT id_hash FROM sessions").first<{ id_hash: string }>();
    expect(row?.id_hash).toBeTruthy();
    expect(cookies).not.toContain(row?.id_hash);
  });

  it("tetap mengenali orangnya setelah email Google-nya berganti", async () => {
    await loginAs(ana);
    const response = await loginAs({ sub: "g-ana", email: "baru@contoh.test" });
    expect(response.headers.get("Location")).toBe("/app");
  });

  it.each([
    ["belum-terdaftar", { sub: "g-x", email: "asing@contoh.test" }],
    ["belum-terdaftar", { sub: "g-m", email: "member@contoh.test" }],
    ["akun-nonaktif", { sub: "g-n", email: "nonaktif@contoh.test" }],
    ["akun-google-berbeda", { sub: "g-lain", email: "tertaut@contoh.test" }],
    ["gangguan", new Error("Google mati")],
  ] as const)("menolak dengan alasan %s", async (reason, next) => {
    await addUser({ id: "member", realm: "member" });
    await addUser({ id: "nonaktif", status: "disabled" });
    await addUser({ id: "tertaut", googleSub: "g-asli" });
    const response = await loginAs(next);
    expect(response.headers.get("Location")).toBe(`/app/masuk?gagal=${reason}`);
    expect(cookiesOf(response)).not.toMatch(/session=\S/);
  });

  it("menolak state yang tidak cocok atau tanpa cookie", async () => {
    profile = ana;
    const start = await call("/auth/google/start");
    const forged = await call("/auth/google/callback?code=kode&state=palsu", {
      headers: { Cookie: cookiesOf(start) },
    });
    expect(forged.headers.get("Location")).toContain("gagal=gangguan");
    const bare = await call("/auth/google/callback?code=kode&state=");
    expect(bare.headers.get("Location")).toContain("gagal=gangguan");
  });
});

describe("development dan production di domain yang sama", () => {
  const DEV = "https://dev.coreisecconsulting.my.id";
  const PRODUCTION = "https://coreisecconsulting.my.id";

  it("Google diminta kembali ke alamat yang sedang dibuka", async () => {
    const seen: string[] = [];
    const site = createApp({
      authServices: (bindings, request) => ({
        ...authServices(bindings, request),
        google: {
          authorizationUrl: async (_, redirectUri) => {
            seen.push(redirectUri);
            return "https://google.test/";
          },
          fetchProfile: async () => ana,
        },
      }),
    });
    const start = await site.request(`${DEV}/auth/google/start`, {}, env);
    expect(seen).toEqual([`${DEV}/auth/google/callback`]);
    // Tanpa Domain, cookie tidak pernah terkirim ke production atau subdomain lain.
    expect(start.headers.getSetCookie().join()).toMatch(/^__Host-/);
    expect(start.headers.getSetCookie().join()).not.toMatch(/domain=/i);
  });

  it.each([
    ["penanda browser same-site", { "Sec-Fetch-Site": "same-site" }],
    ["Origin production", { Origin: PRODUCTION }],
    ["tanpa penanda apa pun", {}],
  ])("menolak penulisan dari alamat lain: %s", async (_, headers) => {
    const cookie = cookiesOf(await loginAs(ana));
    const logout = (extra: Record<string, string>) =>
      app.request(
        `${DEV}/auth/logout`,
        { method: "POST", headers: { Cookie: cookie, ...extra } },
        env,
      );
    expect((await logout(headers)).status).toBe(403);
    expect((await me(cookie)).status).toBe(200);
    expect((await logout({ Origin: DEV })).status).toBe(204);
  });
});

describe("sesi", () => {
  it("mati seketika setelah keluar", async () => {
    const cookie = cookiesOf(await loginAs(ana));
    await call("/auth/logout", { method: "POST", headers: { Cookie: cookie } });
    expect((await me(cookie)).status).toBe(401);
  });

  it("mati di semua perangkat", async () => {
    const phone = cookiesOf(await loginAs(ana));
    const laptop = cookiesOf(await loginAs(ana));
    const { data } = meResponseSchema.parse(await (await me(laptop)).json());
    await call("/api/v1/me/sessions", {
      method: "DELETE",
      headers: { Cookie: laptop, [EXPECTED_ACTOR_HEADER]: data.id },
    });
    expect((await me(phone)).status).toBe(401);
  });

  it("mengikuti perubahan peran dan status pada request berikutnya", async () => {
    const cookie = cookiesOf(await loginAs(ana));
    const users = () => call("/api/v1/admin/users", { headers: { Cookie: cookie } });
    expect((await users()).status).toBe(200);
    await env.DB.exec("DELETE FROM user_roles WHERE user_id = 'ana'");
    expect((await users()).status).toBe(403);
    await env.DB.exec("UPDATE users SET status = 'disabled' WHERE id = 'ana'");
    expect((await users()).status).toBe(401);
  });

  it("menolak sesi kedaluwarsa dan token asal", async () => {
    const cookie = cookiesOf(await loginAs(ana));
    await env.DB.exec("UPDATE sessions SET expires_at = 1");
    expect((await me(cookie)).status).toBe(401);
    expect((await me("__Host-cic_session=asal")).status).toBe(401);
  });
});

describe("login lokal", () => {
  const login = (host: string) =>
    app.request(
      `${host}/auth/local`,
      {
        method: "POST",
        headers: { "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "ana" }),
      },
      env,
    );
  const options = async (host: string) =>
    loginOptionsSchema.parse(await (await app.request(`${host}/auth/options`, {}, env)).json());

  it("tersedia di komputer sendiri", async () => {
    expect((await options("http://localhost")).data.localUsers).toHaveLength(1);
    const response = await login("http://localhost");
    expect(response.status).toBe(204);
    expect((await me(cookiesOf(response))).status).toBe(200);
  });

  it("tidak ada di alamat publik", async () => {
    expect((await options("https://cic.example.com")).data.localUsers).toEqual([]);
    expect((await login("https://cic.example.com")).status).toBe(404);
  });
});
