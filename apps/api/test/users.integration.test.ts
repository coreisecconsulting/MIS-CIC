import { env } from "cloudflare:workers";
import {
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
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
