import { env } from "cloudflare:workers";
import {
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
  userDetailResponseSchema,
  userPageSchema,
  userResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { addUser, admin, clearIdentity } from "./fixtures";

const app = createApp({ resolveActor: async () => admin });
const send = (method: string, path: string, body?: unknown) =>
  app.request(
    `/api/v1/admin${path}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        [EXPECTED_ACTOR_HEADER]: admin.userId,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
    env,
  );
const fieldsOf = async (response: Response) =>
  errorResponseSchema.parse(await response.json()).error.fields;

const budi = { name: "Budi", email: "Budi@Contoh.test", roleIds: ["role-qa"] };
const create = async () =>
  userResponseSchema.parse(await (await send("POST", "/users", budi)).json()).data;

beforeEach(async () => {
  await clearIdentity();
  await addUser({ id: admin.userId, roles: ["role-super-admin"] });
});

describe("kelola pengguna", () => {
  it("menambah pengguna, lalu menampilkannya beserta peran", async () => {
    await create();
    await addUser({ id: "member", realm: "member" });
    const page = userPageSchema.parse(await (await send("GET", "/users?q=budi")).json());
    expect(page.data).toMatchObject([
      { name: "Budi", email: "Budi@Contoh.test", roles: [{ id: "role-qa", name: "QA" }] },
    ]);
    const all = userPageSchema.parse(await (await send("GET", "/users")).json());
    expect(all.meta.total).toBe(2);
  });

  it("menolak email yang sama walaupun beda huruf besar", async () => {
    await create();
    const response = await send("POST", "/users", { ...budi, email: "budi@contoh.test" });
    expect(response.status).toBe(400);
    expect(await fieldsOf(response)).toHaveProperty("email");
  });

  it("menolak peran yang tidak dikenal", async () => {
    const response = await send("POST", "/users", { ...budi, roleIds: ["role-palsu"] });
    expect(await fieldsOf(response)).toHaveProperty("roleIds");
  });

  it("mengganti peran, lalu mencabut sesi saat dinonaktifkan", async () => {
    const { id } = await create();
    await env.DB.prepare(
      `INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at)
       VALUES ('h', ?, 0, 0, 1)`,
    )
      .bind(id)
      .run();
    const response = await send("PATCH", `/users/${id}`, {
      name: "Budi",
      roleIds: ["role-marketing"],
      status: "disabled",
      version: 1,
    });
    expect(response.status).toBe(200);
    const page = userPageSchema.parse(await (await send("GET", "/users?status=disabled")).json());
    expect(page.data[0]?.roles).toEqual([{ id: "role-marketing", name: "Marketing" }]);
    const session = await env.DB.prepare("SELECT revoked_at FROM sessions").first();
    expect(session?.revoked_at).toBeTruthy();
  });

  it("tidak mengubah apa pun bila versinya usang", async () => {
    const { id } = await create();
    const response = await send("PATCH", `/users/${id}`, {
      name: "Budi",
      roleIds: ["role-super-admin"],
      status: "active",
      version: 9,
    });
    expect(response.status).toBe(409);
    const role = await env.DB.prepare("SELECT role_id FROM user_roles WHERE user_id = ?")
      .bind(id)
      .first();
    expect(role).toEqual({ role_id: "role-qa" });
  });

  it.each([
    { roleIds: ["role-qa"], status: "active" },
    { roleIds: ["role-super-admin"], status: "disabled" },
  ])("mencegah admin mengunci dirinya sendiri: %o", async (change) => {
    const response = await send("PATCH", `/users/${admin.userId}`, {
      name: "Admin",
      version: 1,
      ...change,
    });
    expect(response.status).toBe(422);
  });

  it("menjawab 404 untuk member dan pengguna yang tidak ada", async () => {
    await addUser({ id: "member", realm: "member" });
    const body = { name: "Xx", roleIds: ["role-qa"], status: "active", version: 1 };
    expect((await send("PATCH", "/users/member", body)).status).toBe(404);
    expect((await send("PATCH", "/users/tidak-ada", body)).status).toBe(404);
  });
});

describe("saringan peran", () => {
  const list = async (query: string) =>
    userPageSchema.parse(await (await send("GET", `/users?${query}`)).json());

  it("berlaku untuk seluruh daftar: total dan halamannya ikut, dan peran ganda dihitung sekali", async () => {
    for (let index = 0; index < 12; index += 1)
      await addUser({
        id: `qa-${String(index).padStart(2, "0")}`,
        roles: ["role-qa", "role-marketing"],
      });
    await addUser({ id: "marketing", roles: ["role-marketing"] });
    await addUser({ id: "anggota", realm: "member", roles: ["role-member"] });

    const first = await list("role=role-qa&pageSize=10");
    const second = await list("role=role-qa&pageSize=10&page=2");
    expect([first.meta.total, first.data.length, second.data.length]).toEqual([12, 10, 2]);
    expect(new Set([...first.data, ...second.data].map(({ id }) => id)).size).toBe(12);
    // Semua peran orangnya tetap tampil, bukan hanya yang disaring.
    expect(first.data[0]?.roles.map(({ id }) => id).sort()).toEqual(["role-marketing", "role-qa"]);
    expect((await list("role=role-marketing")).meta.total).toBe(13);
    expect((await list("")).meta.total).toBe(14);
  });

  it("bergabung dengan pencarian dan status, dan tidak pernah membuka member", async () => {
    await addUser({ id: "qa-aktif", roles: ["role-qa"] });
    await addUser({ id: "qa-nonaktif", roles: ["role-qa"], status: "disabled" });
    await addUser({ id: "anggota", realm: "member", roles: ["role-member"] });
    expect((await list("role=role-qa&status=disabled")).data.map(({ id }) => id)).toEqual([
      "qa-nonaktif",
    ]);
    expect((await list("role=role-qa&q=qa-aktif")).meta.total).toBe(1);
    expect((await list("role=role-member")).meta.total).toBe(0);
    expect((await list("role=tidak-ada")).meta.total).toBe(0);
  });
});

describe("rincian pengguna", () => {
  it("memuat peran, waktu dibuat, dan ada tidaknya tautan Google, tanpa ID akunnya", async () => {
    await addUser({ id: "tertaut", roles: ["role-qa"], googleSub: "RAHASIA-SUB" });
    const text = await (await send("GET", "/users/tertaut")).text();
    expect(text).not.toContain("RAHASIA");
    expect(userDetailResponseSchema.parse(JSON.parse(text)).data).toMatchObject({
      id: "tertaut",
      roles: [{ id: "role-qa" }],
      isGoogleLinked: true,
      createdAt: "1970-01-01T00:00:00.000Z",
    });
    const { id } = await create();
    const fresh = await (await send("GET", `/users/${id}`)).json();
    expect(userDetailResponseSchema.parse(fresh).data.isGoogleLinked).toBe(false);
  });

  it("404 untuk member dan yang tidak ada, dan 403 tanpa izinnya", async () => {
    await addUser({ id: "anggota", realm: "member" });
    for (const id of ["anggota", "tidak-ada"])
      expect((await send("GET", `/users/${id}`)).status).toBe(404);
    const outsider = createApp({
      resolveActor: async () => ({ ...admin, permissions: new Map() }),
    });
    const response = await outsider.request(
      `/api/v1/admin/users/${admin.userId}`,
      { headers: { [EXPECTED_ACTOR_HEADER]: admin.userId } },
      env,
    );
    expect(response.status).toBe(403);
  });
});
