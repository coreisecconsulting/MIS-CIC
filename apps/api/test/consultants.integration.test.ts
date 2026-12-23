import { env } from "cloudflare:workers";
import {
  consultantDetailResponseSchema,
  consultantFormOptionsResponseSchema,
  createdConsultantResponseSchema,
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
  linkableUserListSchema,
  type Permission,
  type Scope,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { type Actor, mergePermissions } from "../src/kernel/actor";
import { addUser, clearIdentity } from "./fixtures";

/** Izin dibaca dari migration, supaya yang diuji adalah pembagian yang sebenarnya. */
async function actorWith(role: string): Promise<Actor> {
  const { results } = await env.DB.prepare(
    "SELECT permission_key, scope FROM role_permissions WHERE role_id = ?",
  )
    .bind(role)
    .all<{ permission_key: Permission; scope: Scope }>();
  return {
    userId: "user-actor",
    name: "Pelaku Contoh",
    permissions: mergePermissions(results.map((row) => [row.permission_key, row.scope])),
  };
}

const withPermissions = (...grants: [Permission, Scope][]): Actor => ({
  userId: "user-actor",
  name: "Pelaku Contoh",
  permissions: new Map(grants),
});

function send(actor: Actor, method: string, path: string, body?: unknown) {
  return createApp({ resolveActor: async () => actor }).request(
    `/api/v1/consultants${path}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        [EXPECTED_ACTOR_HEADER]: actor.userId,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
    env,
  );
}

const errorOf = async (response: Response) =>
  errorResponseSchema.parse(await response.json()).error;
const createdOf = async (response: Response) => {
  expect(response.status).toBe(201);
  return createdConsultantResponseSchema.parse(await response.json()).data;
};
const total = async (table: string, where = "1 = 1") =>
  (
    await env.DB.prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE ${where}`).first<{
      total: number;
    }>()
  )?.total;

const profile = {
  nickname: "Contoh",
  gender: "female",
  cityCode: "3201",
  classOriginOptionId: "opt-origin",
  cohortOptionId: "opt-batch",
  expertiseIds: ["opt-skill"],
  businessSectorIds: ["opt-sector"],
  serviceProvinceCodes: ["32", "31"],
  joinedOn: "2026-01-15",
};
const input = {
  ...profile,
  name: "Nama Konsultan",
  email: "Konsultan.Baru@contoh.test",
  phoneE164: "+62 812-0000-0001",
  currentActivity: "",
  personalMeetingUrl: "https://rapat.contoh.test/a",
  internalNotes: "Catatan rahasia",
};

let operations: Actor;

beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: "user-actor", roles: ["role-operations"] });
  await env.DB.batch(
    [
      ["opt-origin", "class_origin", 1],
      ["opt-batch", "batch", 1],
      ["opt-skill", "expertise", 1],
      ["opt-old", "expertise", 0],
      ["opt-sector", "business_sector", 1],
    ].map(([id, set, active]) =>
      env.DB.prepare(
        `INSERT INTO master_options (id, set_key, code, label, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, 0)`,
      ).bind(id, set, id, `Label ${id}`, active),
    ),
  );
  operations = await actorWith("role-operations");
});

describe("membuat konsultan", () => {
  it("menyimpan profil dan akun nonaktif, lalu menampilkan rinciannya", async () => {
    const created = await createdOf(await send(operations, "POST", "", input));
    expect(created.code).toBe("CIC-K-0001");

    const response = await send(operations, "GET", `/${created.id}`);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    const { data } = consultantDetailResponseSchema.parse(await response.json());
    expect(data).toMatchObject({
      id: created.id,
      code: "CIC-K-0001",
      name: "Nama Konsultan",
      email: "Konsultan.Baru@contoh.test",
      phoneE164: "+6281200000001",
      provinceCode: "32",
      provinceName: "Jawa Barat",
      classOriginLabel: "Label opt-origin",
      cohortLabel: "Label opt-batch",
      expertise: ["Label opt-skill"],
      businessSectors: ["Label opt-sector"],
      currentActivity: null,
      internalNotes: "Catatan rahasia",
      isHiddenOnLanding: false,
      isAvailable: true,
      version: 1,
    });
    expect([...data.serviceProvinceCodes].sort()).toEqual(["31", "32"]);
    expect(data.serviceProvinces).toHaveLength(2);

    expect(
      await total("users", "status = 'disabled' AND disabled_reason = 'belum-diaktifkan'"),
    ).toBe(1);
  });

  it("mencatat audit tanpa kontak atau catatan", async () => {
    await createdOf(await send(operations, "POST", "", input));
    const { results } = await env.DB.prepare(
      "SELECT action, actor_user_id, metadata_json FROM audit_logs ORDER BY id",
    ).all();
    expect(results.map((row) => row.action)).toEqual(["user.created", "consultant.created"]);
    expect(results.every((row) => row.actor_user_id === "user-actor")).toBe(true);
    expect(JSON.stringify(results)).not.toMatch(/contoh\.test|0000-?0001|rahasia/i);
  });

  it.each([
    ["email", { phoneE164: "+6281200000002" }],
    ["phoneE164", { email: "lain@contoh.test" }],
  ])("menolak %s ganda tanpa menyimpan apa pun atau menyebut pemiliknya", async (field, change) => {
    await createdOf(await send(operations, "POST", "", input));
    const before = await total("audit_logs");
    const response = await send(operations, "POST", "", {
      ...input,
      name: "Orang Kedua",
      ...change,
    });
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(Object.keys(error.fields ?? {})).toEqual([field]);
    expect(JSON.stringify(error)).not.toContain("Nama Konsultan");
    expect(await total("users", "full_name = 'Orang Kedua'")).toBe(0);
    expect(await total("consultants")).toBe(1);
    expect(await total("audit_logs")).toBe(before);
    // Nomor urut yang batal tidak terpakai.
    const next = { ...input, email: "ketiga@contoh.test", phoneE164: "+6281200000003" };
    expect((await createdOf(await send(operations, "POST", "", next))).code).toBe("CIC-K-0002");
  });

  it("memberi kode berbeda dan berurutan saat disimpan bersamaan", async () => {
    const codes = await Promise.all(
      Array.from({ length: 6 }, async (_, index) => {
        const body = {
          ...input,
          email: `k${index}@contoh.test`,
          phoneE164: `+62812000010${index}`,
        };
        return (await createdOf(await send(operations, "POST", "", body))).code;
      }),
    );
    expect(codes.sort()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `CIC-K-000${n}`));
  });

  it("email yang sama disimpan bersamaan hanya berhasil sekali", async () => {
    const responses = await Promise.all(
      ["+6281200000011", "+6281200000012"].map((phoneE164) =>
        send(operations, "POST", "", { ...input, phoneE164 }),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([201, 400]);
    expect(await total("consultants")).toBe(1);
  });

  it.each([
    ["cityCode", { cityCode: "9999" }],
    ["expertiseIds", { expertiseIds: ["opt-old"] }],
    ["expertiseIds", { expertiseIds: ["opt-sector"] }],
    ["cohortOptionId", { cohortOptionId: "opt-origin" }],
    ["serviceProvinceCodes", { serviceProvinceCodes: ["99"] }],
    ["phoneE164", { phoneE164: "0812000001" }],
    ["status", { status: "active" }],
  ])("menolak %s yang tidak sah: %o", async (field, change) => {
    const response = await send(operations, "POST", "", { ...input, ...change });
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
    expect(await total("users")).toBe(1);
  });
});

describe("menautkan akun yang ada", () => {
  const link = (change = {}) => ({ ...profile, userId: "user-lama", userVersion: 1, ...change });
  const candidates = async (actor: Actor, q = "") =>
    linkableUserListSchema.parse(
      await (await send(actor, "GET", `/linkable-users?q=${encodeURIComponent(q)}`)).json(),
    ).data;

  beforeEach(async () => {
    await addUser({ id: "user-lama", roles: ["role-qa"] });
    await addUser({ id: "member-lama", realm: "member" });
  });

  it("hanya menawarkan akun internal tanpa profil, lalu menautkan yang dipilih", async () => {
    expect(await candidates(operations, "LAMA")).toEqual([
      {
        id: "user-lama",
        name: "Nama user-lama",
        email: "user-lama@contoh.test",
        status: "active",
        version: 1,
      },
    ]);
    // `%` adalah huruf biasa, bukan "semua".
    expect(await candidates(operations, "%")).toEqual([]);

    const created = await createdOf(await send(operations, "POST", "/link", link()));
    expect(await candidates(operations, "lama")).toEqual([]);
    const user = await env.DB.prepare(
      "SELECT status, version FROM users WHERE id = 'user-lama'",
    ).first();
    expect(user).toEqual({ status: "active", version: 2 });
    expect(await total("audit_logs", `entity_id = '${created.id}'`)).toBe(1);
    expect(await total("user_roles", "user_id = 'user-lama'")).toBe(2);
  });

  it("menolak pilihan yang sudah berubah tanpa menyimpan apa pun", async () => {
    await env.DB.exec("UPDATE users SET version = 2 WHERE id = 'user-lama'");
    const response = await send(operations, "POST", "/link", link());
    expect(response.status).toBe(409);
    expect((await errorOf(response)).code).toBe("STALE_VERSION");
    expect(await total("consultants")).toBe(0);
    expect(await total("user_roles", "user_id = 'user-lama'")).toBe(1);
  });

  it("menolak akun yang sudah punya profil", async () => {
    await createdOf(await send(operations, "POST", "/link", link()));
    const again = await send(operations, "POST", "/link", link({ userVersion: 2 }));
    expect(again.status).toBe(422);
    expect(await total("consultants")).toBe(1);
  });

  it("menjawab akun member sama persis dengan akun yang tidak ada", async () => {
    const answers = [];
    for (const userId of ["member-lama", "tidak-ada"]) {
      const response = await send(operations, "POST", "/link", link({ userId }));
      const { code, message } = await errorOf(response);
      answers.push({ status: response.status, code, message });
    }
    expect(answers[0]).toEqual(answers[1]);
    expect(answers[0]?.status).toBe(404);
  });

  it("menyembunyikan email dari pengelola tanpa izin kolom, termasuk lewat pencarian", async () => {
    const manager = withPermissions(["consultants.read", "all"], ["consultants.manage", "all"]);
    const [found] = await candidates(manager, "user-lama");
    expect(found).toBeDefined();
    expect(found).not.toHaveProperty("email");
    expect(await candidates(manager, "contoh.test")).toEqual([]);
    expect((await candidates(operations, "contoh.test")).length).toBeGreaterThan(0);

    const notes = await send(manager, "POST", "/link", link({ internalNotes: "Catatan" }));
    expect(notes.status).toBe(403);
    await createdOf(await send(manager, "POST", "/link", link()));
  });
});

describe("hak akses", () => {
  const PRIVATE = [
    "email",
    "phoneE164",
    "personalMeetingUrl",
    "internalNotes",
    "isHiddenOnLanding",
  ];

  it.each([
    ["role-super-admin", true],
    ["role-management", true],
    ["role-operations", true],
    ["role-qa", false],
    ["role-marketing", false],
  ])("%s membuka rincian; kolom pribadi: %s", async (role, sees) => {
    const { id } = await createdOf(await send(operations, "POST", "", input));
    const response = await send(await actorWith(role), "GET", `/${id}`);
    expect(response.status).toBe(200);
    const body = await response.text();
    const { data } = consultantDetailResponseSchema.parse(JSON.parse(body));
    for (const column of PRIVATE) expect(column in data).toBe(sees);
    expect(/contoh\.test|81200000001|rahasia/i.test(body)).toBe(sees);
  });

  it("izin kelola dan ekspor tidak membuka kolom pribadi", async () => {
    const { id } = await createdOf(await send(operations, "POST", "", input));
    const actor = withPermissions(
      ["consultants.read", "all"],
      ["consultants.manage", "all"],
      ["consultants.export", "all"],
    );
    const body = await (await send(actor, "GET", `/${id}`)).text();
    expect(body).not.toMatch(/contoh\.test|81200000001|rahasia/i);
    expect((await send(actor, "POST", "", input)).status).toBe(403);
  });

  it("Konsultan tidak bisa membuka profil lain, membuat, menautkan, atau melihat daftar akun", async () => {
    const { id } = await createdOf(await send(operations, "POST", "", input));
    const consultant = await actorWith("role-consultant");
    const other = await send(consultant, "GET", `/${id}`);
    const missing = await send(consultant, "GET", "/tidak-ada");
    expect([other.status, missing.status]).toEqual([404, 404]);
    expect((await errorOf(other)).message).toBe((await errorOf(missing)).message);

    const link = { ...profile, userId: "user-actor", userVersion: 1 };
    expect((await send(consultant, "POST", "", input)).status).toBe(403);
    expect((await send(consultant, "POST", "/link", link)).status).toBe(403);
    expect((await send(consultant, "GET", "/linkable-users")).status).toBe(403);
    expect((await send(consultant, "GET", "/form-options")).status).toBe(403);
    expect(await total("consultants")).toBe(1);
  });

  it.each(["role-management", "role-qa", "role-marketing"])(
    "%s tidak bisa membuat",
    async (role) => {
      expect((await send(await actorWith(role), "POST", "", input)).status).toBe(403);
    },
  );

  it("menjawab 404 untuk konsultan yang tidak ada", async () => {
    expect((await send(operations, "GET", "/tidak-ada")).status).toBe(404);
  });

  it("Operasional mendapat pilihan aktif formulir tanpa izin master data", async () => {
    expect(operations.permissions.has("master-data.manage")).toBe(false);
    // Kelompok lain di master data tidak boleh ikut terkirim, walau aktif.
    await env.DB.exec(
      "INSERT INTO master_options (id, set_key, code, label, created_at, updated_at) VALUES ('opt-lain', 'kelompok_lain', 'lain', 'Lain', 0, 0)",
    );
    const body = await (await send(operations, "GET", "/form-options")).json<{ data: object[] }>();
    for (const option of body.data)
      expect(Object.keys(option).sort()).toEqual(["id", "label", "set"]);
    const { data } = consultantFormOptionsResponseSchema.parse(body);
    expect(data.map((option) => option.id).sort()).toEqual([
      "opt-batch",
      "opt-origin",
      "opt-sector",
      "opt-skill",
    ]);
  });
});
