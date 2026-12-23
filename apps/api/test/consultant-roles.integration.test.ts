import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER, meResponseSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { hashToken } from "../src/modules/identity/application/tokens";
import { addUser, clearIdentity } from "./fixtures";

// Lewat sesi sungguhan, supaya penggabungan peran yang diuji adalah yang dipakai aplikasi.

const app = createApp();
async function signIn(id: string, roles: string[], realm: "internal" | "member" = "internal") {
  await addUser({ id, roles, realm });
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(await hashToken(`token-${id}`), id, now, now, now + 3_600_000)
    .run();
  return (method: string, path: string, body?: unknown) =>
    app.request(
      `http://localhost/api/v1${path}`,
      {
        method,
        headers: {
          Cookie: `__Host-cic_session=token-${id}`,
          "Content-Type": "application/json",
          "Sec-Fetch-Site": "same-origin",
          [EXPECTED_ACTOR_HEADER]: id,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      },
      env,
    );
}
const addProfile = (id: string, userId: string, code: string) =>
  env.DB.prepare(
    `INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
       class_origin_option_id, cohort_option_id, joined_on, availability_confirmed_at,
       internal_notes, created_at, updated_at)
     VALUES (?, ?, ?, 'Lama', 'male', '3201', 'o', 'b', '2026-01-01', 0, 'Catatan rahasia', 0, 0)`,
  )
    .bind(id, code, userId)
    .run();
const statuses = async (send: Awaited<ReturnType<typeof signIn>>) => ({
  list: (await send("GET", "/consultants")).status,
  own: (await send("GET", "/me/consultant-profile")).status,
  editOther: (await send("PATCH", "/consultants/c-lain", { version: 1, nickname: "X" })).status,
  editOwn: (await send("PATCH", "/me/consultant-profile", { version: 1, nickname: "Baru" })).status,
});

beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await env.DB.exec(
    "INSERT INTO master_options (id, set_key, code, label, created_at, updated_at) VALUES ('o', 'class_origin', 'o', 'o', 0, 0), ('b', 'batch', 'b', 'b', 0, 0)",
  );
  await addUser({ id: "lain" });
  await addProfile("c-lain", "lain", "CIC-K-0009");
});

describe("akses menurut peran", () => {
  it.each([
    [
      "konsultan saja",
      ["role-consultant"],
      { list: 403, own: 200, editOther: 403, editOwn: 200 },
      ["consultants.manage", "consultants.read"],
    ],
    [
      "Operasional sekaligus konsultan",
      ["role-operations", "role-consultant"],
      { list: 200, own: 200, editOther: 200, editOwn: 200 },
      ["consultants.manage", "consultants.read"],
    ],
    [
      "QA sekaligus konsultan: membaca semua, mengubah hanya milik sendiri",
      ["role-qa", "role-consultant"],
      { list: 200, own: 200, editOther: 403, editOwn: 200 },
      ["consultants.manage", "consultants.read"],
    ],
  ])("%s", async (_, roles, expected, ownPermissions) => {
    const send = await signIn("orang", roles);
    await addProfile("c-orang", "orang", "CIC-K-0001");
    expect(await statuses(send)).toEqual(expected);
    const { data } = meResponseSchema.parse(await (await send("GET", "/me")).json());
    expect([...data.ownPermissions].sort()).toEqual(ownPermissions);
    // Lewat Profil Saya, catatan internal tidak terkirim walau perannya juga pengelola.
    expect(await (await send("GET", "/me/consultant-profile")).text()).not.toContain("rahasia");
    const other = await env.DB.prepare(
      "SELECT nickname FROM consultants WHERE id = 'c-lain'",
    ).first();
    expect(other).toEqual({ nickname: expected.editOther === 200 ? "X" : "Lama" });
  });

  it("pengelola saja: mengelola semua, tanpa izin own dan tanpa profil sendiri", async () => {
    const send = await signIn("orang", ["role-operations"]);
    expect(await statuses(send)).toEqual({ list: 200, own: 200, editOther: 200, editOwn: 404 });
    const body = await (await send("GET", "/me/consultant-profile")).json();
    expect(body).toEqual({ data: null });
    const { data } = meResponseSchema.parse(await (await send("GET", "/me")).json());
    expect(data.ownPermissions).toEqual([]);
  });

  it("member tidak punya akses apa pun, juga bila dikaitkan ke sebuah profil", async () => {
    const send = await signIn("orang", [], "member");
    await addProfile("c-orang", "orang", "CIC-K-0001");
    expect(await statuses(send)).toEqual({ list: 403, own: 403, editOther: 403, editOwn: 403 });
    const { data } = meResponseSchema.parse(await (await send("GET", "/me")).json());
    expect(data).toMatchObject({ permissions: [], scopes: {}, ownPermissions: [] });
  });

  it("peran gabungan dengan profil terarsip: bisa melihat, tidak bisa mengubah lewat Profil Saya", async () => {
    const send = await signIn("orang", ["role-operations", "role-consultant"]);
    await addProfile("c-orang", "orang", "CIC-K-0001");
    await env.DB.exec("UPDATE consultants SET archived_at = 1 WHERE id = 'c-orang'");
    expect((await send("GET", "/me/consultant-profile")).status).toBe(200);
    const edit = await send("PATCH", "/me/consultant-profile", { version: 1, nickname: "Baru" });
    expect(edit.status).toBe(422);
  });
});
