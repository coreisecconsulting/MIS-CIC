import { env } from "cloudflare:workers";
import {
  consultantDetailResponseSchema,
  consultantVersionResponseSchema,
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
  type Permission,
  type Scope,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { type Actor, mergePermissions } from "../src/kernel/actor";
import { StaleVersionError } from "../src/kernel/app-error";
import { applyChanges } from "../src/modules/consultants/domain/changes";
import { D1ConsultantEditor } from "../src/modules/consultants/infrastructure/d1-consultant-editor";
import { D1ConsultantRepository } from "../src/modules/consultants/infrastructure/d1-consultant-repository";
import { addUser, clearIdentity } from "./fixtures";

async function actorWith(role: string): Promise<Actor> {
  const { results } = await env.DB.prepare(
    "SELECT permission_key, scope FROM role_permissions WHERE role_id = ?",
  )
    .bind(role)
    .all<{ permission_key: Permission; scope: Scope }>();
  return {
    userId: "user-actor",
    name: "Pelaku",
    permissions: mergePermissions(results.map((row) => [row.permission_key, row.scope])),
  };
}
const send = (
  actor: Actor,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = { [EXPECTED_ACTOR_HEADER]: actor.userId },
) =>
  createApp({ resolveActor: async () => actor }).request(
    `/api/v1/consultants${path}`,
    {
      method,
      headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin", ...headers },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
    env,
  );
const patch = (body: object, actor = operations) => send(actor, "PATCH", "/c1", body);
const errorOf = async (response: Response) =>
  errorResponseSchema.parse(await response.json()).error;
const detail = async (actor = operations) =>
  consultantDetailResponseSchema.parse(await (await send(actor, "GET", "/c1")).json()).data;
const row = <Row>(sql: string) => env.DB.prepare(sql).first<Row>();
const snapshot = async () =>
  JSON.stringify(
    await env.DB.batch(
      [
        "consultants",
        "users",
        "user_roles",
        "consultant_options",
        "consultant_service_areas",
        "audit_logs",
      ].map((table) => env.DB.prepare(`SELECT * FROM ${table} ORDER BY 1, 2`)),
    ).then((tables) => tables.map((table) => table.results)),
  );

let operations: Actor;
beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: "user-actor", roles: ["role-operations"] });
  await addUser({ id: "u1", roles: ["role-consultant", "role-qa"] });
  await addUser({ id: "u2" });
  await env.DB.batch([
    ...[
      ["o-1", "class_origin", 1],
      ["o-2", "class_origin", 1],
      ["b-1", "batch", 1],
      ["e-1", "expertise", 1],
      ["e-2", "expertise", 1],
      ["e-off", "expertise", 0],
      ["s-1", "business_sector", 1],
    ].map(([id, set, active]) =>
      env.DB.prepare(
        `INSERT INTO master_options (id, set_key, code, label, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?1, ?1, ?3, 0, 0)`,
      ).bind(id, set, active),
    ),
    env.DB.prepare("UPDATE users SET phone_e164 = '+6281100000001' WHERE id = 'u1'"),
    env.DB.prepare("UPDATE users SET phone_e164 = '+6281100000002' WHERE id = 'u2'"),
    env.DB.prepare(
      `INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
         class_origin_option_id, cohort_option_id, joined_on, availability_confirmed_at,
         internal_notes, created_at, updated_at)
       VALUES ('c1', 'CIC-K-0001', 'u1', 'Lama', 'male', '3201', 'o-1', 'b-1', '2026-01-01', 5,
         'Catatan rahasia', 0, 0)`,
    ),
    env.DB.prepare("INSERT INTO consultant_options VALUES ('c1', 'e-1'), ('c1', 'e-off')"),
    env.DB.prepare("INSERT INTO consultant_service_areas VALUES ('c1', '32'), ('c1', '31')"),
  ]);
  operations = await actorWith("role-operations");
});

describe("mengubah profil", () => {
  it("menyimpan hanya yang dikirim, dan kode serta akun tetap", async () => {
    const response = await patch({
      version: 1,
      nickname: "Baru",
      cityCode: "3171",
      expertiseIds: ["e-off", "e-2"],
      businessSectorIds: ["s-1"],
      serviceProvinceCodes: ["31"],
      name: "Nama Baru",
      phoneE164: "+62 811-0000-0009",
      internalNotes: " ",
    });
    expect(response.status).toBe(200);
    expect(consultantVersionResponseSchema.parse(await response.json()).data).toEqual({
      id: "c1",
      version: 2,
    });
    const saved = await detail();
    expect(saved).toMatchObject({
      code: "CIC-K-0001",
      name: "Nama Baru",
      phoneE164: "+6281100000009",
      email: "u1@contoh.test",
      nickname: "Baru",
      provinceCode: "31",
      classOriginOptionId: "o-1",
      businessSectorIds: ["s-1"],
      serviceProvinceCodes: ["31"],
      internalNotes: null,
      joinedOn: "2026-01-01",
      version: 2,
    });
    expect([...saved.expertiseIds].sort()).toEqual(["e-2", "e-off"]);
    const account = await row("SELECT status, version FROM users WHERE id = 'u1'");
    expect(account).toEqual({ status: "active", version: 2 });
    const profile = await row<object>(
      "SELECT user_id, availability_confirmed_at FROM consultants WHERE id = 'c1'",
    );
    expect(profile).toEqual({ user_id: "u1", availability_confirmed_at: 5 });
  });

  it("audit mencatat nama kolom tanpa nilainya", async () => {
    await patch({ version: 1, internalNotes: "Sangat rahasia", phoneE164: "+6281100000009" });
    const log = await row<{ action: string; metadata_json: string }>(
      "SELECT action, metadata_json FROM audit_logs",
    );
    expect(log?.action).toBe("consultant.updated");
    expect(JSON.parse(log?.metadata_json ?? "")).toEqual({
      fields: ["internalNotes", "phoneE164"],
    });
  });

  it("ketersediaan memperbarui waktu konfirmasi dan tercatat", async () => {
    expect((await patch({ version: 1, isAvailable: false })).status).toBe(200);
    const saved = await row<{ is_available: number; availability_confirmed_at: number }>(
      "SELECT is_available, availability_confirmed_at FROM consultants",
    );
    expect(saved?.is_available).toBe(0);
    expect(saved?.availability_confirmed_at).toBeGreaterThan(5);
    const log = await row<{ metadata_json: string }>("SELECT metadata_json FROM audit_logs");
    expect(JSON.parse(log?.metadata_json ?? "")).toEqual({
      fields: ["isAvailable"],
      isAvailable: false,
    });
  });

  it("nilai yang sama tidak menulis apa pun", async () => {
    const before = await snapshot();
    const response = await patch({
      version: 1,
      nickname: "Lama",
      serviceProvinceCodes: ["31", "32"],
    });
    expect(response.status).toBe(200);
    expect(await snapshot()).toBe(before);
  });

  it.each([
    [{ version: 1, email: "x@contoh.test" }, "email"],
    [{ version: 1, code: "CIC-K-0009" }, "code"],
    [{ version: 1, userId: "u2" }, "userId"],
    [{ version: 1, archivedAt: null }, "archivedAt"],
    [{ version: 1, expertiseIds: [] }, "expertiseIds"],
    [{ version: 1, expertiseIds: ["s-1"] }, "expertiseIds"],
    [{ version: 1, cityCode: "9999" }, "cityCode"],
    [{ version: 1, phoneE164: "+6281100000002" }, "phoneE164"],
  ])("menolak %o tanpa mengubah apa pun", async (body, field) => {
    const before = await snapshot();
    const response = await patch(body);
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.fields).toHaveProperty(field);
    expect(JSON.stringify(error)).not.toMatch(/u2|Nama u2/);
    expect(await snapshot()).toBe(before);
  });
});

describe("pilihan nonaktif", () => {
  it("yang sudah dipakai boleh tetap, juga saat pilihan lain diubah", async () => {
    expect((await patch({ version: 1, expertiseIds: ["e-off"] })).status).toBe(200);
    expect((await detail()).expertiseIds).toEqual(["e-off"]);
  });

  it("yang sudah dilepas tidak bisa dipilih lagi", async () => {
    await patch({ version: 1, expertiseIds: ["e-1"] });
    const response = await patch({ version: 2, expertiseIds: ["e-1", "e-off"] });
    expect((await errorOf(response)).fields).toHaveProperty("expertiseIds");
  });

  it("pilihan baru yang dinonaktifkan sesudah validasi membatalkan seluruh batch", async () => {
    const current = await new D1ConsultantRepository(env.DB).findById("c1");
    if (!current) throw new Error("profil contoh hilang");
    const update = applyChanges(current, { classOriginOptionId: "o-2", nickname: "Baru" });
    await env.DB.exec("UPDATE master_options SET is_active = 0 WHERE id = 'o-2'");
    const before = await snapshot();
    await expect(
      new D1ConsultantEditor(env.DB).update(
        { current, ...update, contact: { name: "Nama Baru" } },
        operations,
        9,
      ),
    ).rejects.toBeInstanceOf(StaleVersionError);
    expect(await snapshot()).toBe(before);
  });
});

describe("versi dan perubahan bersamaan", () => {
  it.each([
    ["PATCH", "/c1", { version: 7, nickname: "Baru" }],
    ["POST", "/c1/archive", { version: 7 }],
    ["POST", "/c1/restore", { version: 7 }],
  ])("%s %s dengan versi usang dijawab 409", async (method, path, body) => {
    const before = await snapshot();
    const response = await send(operations, method, path, body);
    expect(response.status).toBe(409);
    expect((await errorOf(response)).code).toBe("STALE_VERSION");
    expect(await snapshot()).toBe(before);
  });

  it("dari dua perubahan bersamaan hanya satu yang tersimpan, lengkap dengan satu audit", async () => {
    const responses = await Promise.all([
      patch({ version: 1, nickname: "Satu", name: "Nama Satu" }),
      patch({ version: 1, nickname: "Dua", name: "Nama Dua" }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const saved = await detail();
    expect(saved.name).toBe(`Nama ${saved.nickname}`);
    expect(await row("SELECT COUNT(*) AS n FROM audit_logs")).toEqual({ n: 1 });
  });

  it("ubah dan arsip bersamaan tidak pernah mengubah profil yang terarsip", async () => {
    const [edited, archived] = await Promise.all([
      patch({ version: 1, nickname: "Baru" }),
      send(operations, "POST", "/c1/archive", { version: 1 }),
    ]);
    expect([edited.status, archived.status].sort()).toEqual([200, 409]);
    const saved = await detail();
    expect(saved.archivedAt === null).toBe(saved.nickname === "Baru");
  });
});

describe("arsip dan pulihkan", () => {
  const related = async () =>
    JSON.stringify(
      (
        await env.DB.batch(
          ["users", "user_roles", "consultant_options", "consultant_service_areas"].map((table) =>
            env.DB.prepare(`SELECT * FROM ${table} ORDER BY 1, 2`),
          ),
        )
      ).map((table) => table.results),
    );

  it("mengubah status profil saja; akun, peran, pilihan, dan ketersediaan tetap", async () => {
    const before = await related();
    expect((await send(operations, "POST", "/c1/archive", { version: 1 })).status).toBe(200);
    const archived = await detail();
    expect(archived.archivedAt).not.toBeNull();
    expect(archived).toMatchObject({ code: "CIC-K-0001", isAvailable: true, version: 2 });
    expect(await related()).toBe(before);

    // Pilihan yang dinonaktifkan selama terarsip tidak menghalangi pemulihan.
    await env.DB.exec("UPDATE master_options SET is_active = 0");
    expect((await send(operations, "POST", "/c1/restore", { version: 2 })).status).toBe(200);
    expect(await detail()).toMatchObject({
      archivedAt: null,
      version: 3,
      expertiseIds: ["e-1", "e-off"],
    });
    expect(await related()).toBe(before);
    const { results } = await env.DB.prepare("SELECT action FROM audit_logs ORDER BY id").all();
    expect(results.map((log) => log.action)).toEqual([
      "consultant.archived",
      "consultant.restored",
    ]);
  });

  it("profil terarsip menolak perubahan, ketersediaan, dan arsip ulang", async () => {
    await send(operations, "POST", "/c1/archive", { version: 1 });
    const before = await snapshot();
    for (const response of [
      await patch({ version: 2, nickname: "Baru" }),
      await patch({ version: 2, isAvailable: false }),
      await patch({ version: 2, name: "Nama Baru" }),
      await send(operations, "POST", "/c1/archive", { version: 2 }),
    ])
      expect(response.status).toBe(422);
    expect(await snapshot()).toBe(before);
  });

  it("profil aktif tidak bisa dipulihkan", async () => {
    expect((await send(operations, "POST", "/c1/restore", { version: 1 })).status).toBe(422);
  });
});

describe("hak akses penulisan", () => {
  const writes = [
    ["PATCH", "/c1", { version: 1, nickname: "Baru" }],
    ["POST", "/c1/archive", { version: 1 }],
    ["POST", "/c1/restore", { version: 1 }],
  ] as const;

  it.each(["role-management", "role-qa", "role-marketing", "role-consultant"])(
    "%s ditolak di semua penulisan, termasuk Konsultan (scope own) pada profilnya sendiri",
    async (role) => {
      const actor = { ...(await actorWith(role)), userId: "u1" };
      const before = await snapshot();
      for (const [method, path, body] of writes)
        expect((await send(actor, method, path, body)).status).toBe(403);
      expect(await snapshot()).toBe(before);
    },
  );

  it.each([
    ["phoneE164", "+6281100000009"],
    ["internalNotes", "x"],
    ["personalMeetingUrl", null],
    ["isHiddenOnLanding", true],
  ])("tanpa izin kolom, %s ditolak walau kolom lain sah", async (field, value) => {
    const manager: Actor = {
      ...operations,
      permissions: new Map([
        ["consultants.read", "all"],
        ["consultants.manage", "all"],
      ]),
    };
    const before = await snapshot();
    const response = await patch({ version: 1, nickname: "Baru", [field]: value }, manager);
    expect(response.status).toBe(403);
    expect(await snapshot()).toBe(before);
    expect((await patch({ version: 1, nickname: "Baru" }, manager)).status).toBe(200);
  });

  it.each(writes)("%s %s untuk ID yang tidak ada dijawab 404", async (method, path, body) => {
    const response = await send(operations, method, path.replace("c1", "tidak-ada"), body);
    expect(response.status).toBe(404);
  });

  const create = {
    nickname: "Baru",
    gender: "male",
    cityCode: "3201",
    classOriginOptionId: "o-1",
    cohortOptionId: "b-1",
    expertiseIds: ["e-1"],
    serviceProvinceCodes: ["32"],
    joinedOn: "2026-01-01",
  };
  it.each([
    ...writes,
    ["POST", "", { ...create, name: "Baru", email: "b@contoh.test", phoneE164: "+6281100000009" }],
    ["POST", "/link", { ...create, userId: "u2", userVersion: 1 }],
  ] as const)(
    "%s %s ditolak bila bukan dari pengguna yang membuka layarnya",
    async (method, path, body) => {
      const before = await snapshot();
      for (const headers of [{ [EXPECTED_ACTOR_HEADER]: "u2" }, {}] as Record<string, string>[]) {
        const response = await send(operations, method, path, body, headers);
        expect(response.status).toBe(409);
        expect((await errorOf(response)).code).toBe("ACTOR_MISMATCH");
      }
      expect(await snapshot()).toBe(before);
    },
  );
});
