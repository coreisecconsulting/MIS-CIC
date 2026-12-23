import { env } from "cloudflare:workers";
import {
  CONSULTANT_IMPORT_CHUNK,
  type ConsultantImportResult,
  type ConsultantImportRow,
  consultantImportResponseSchema,
  EXPECTED_ACTOR_HEADER,
  type Permission,
  type Scope,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { Actor } from "../src/kernel/actor";
import { StaleVersionError } from "../src/kernel/app-error";
import { createImportConsultants } from "../src/modules/consultants/application/import-consultants";
import { D1ConsultantImportStore } from "../src/modules/consultants/infrastructure/d1-consultant-import-store";
import { D1ConsultantRepository } from "../src/modules/consultants/infrastructure/d1-consultant-repository";
import { addUser, clearIdentity } from "./fixtures";

const actorWith = (...grants: [Permission, Scope][]): Actor => ({
  userId: "ops",
  name: "Operasional",
  permissions: new Map(grants),
});
const operations = actorWith(
  ["consultants.read", "all"],
  ["consultants.manage", "all"],
  ["consultants.private.read", "all"],
);

const row = (n: number, change: Partial<ConsultantImportRow> = {}): ConsultantImportRow => ({
  email: `orang${n}@contoh.test`,
  name: `Orang ${n}`,
  phoneE164: `+62812${String(n).padStart(8, "0")}`,
  nickname: `O${n}`,
  gender: "female",
  cityCode: "3201",
  classOriginCode: "asal",
  cohortCode: "angkatan",
  joinedOn: "2026-01-15",
  expertiseCodes: ["pajak", "sdm"],
  businessSectorCodes: ["ritel"],
  serviceProvinceCodes: ["32", "31"],
  currentActivity: null,
  ...change,
});
const rows = (count: number) => Array.from({ length: count }, (_, index) => row(index + 1));

type Options = { as?: Actor; expected?: string | null; signedIn?: boolean };
const send = (body: unknown, options: Options = {}) => {
  const { as = operations, expected = as.userId, signedIn = true } = options;
  return createApp({ resolveActor: async () => (signedIn ? as : null) }).request(
    "/api/v1/consultants/import",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        ...(expected ? { [EXPECTED_ACTOR_HEADER]: expected } : {}),
      },
      body: JSON.stringify(body),
    },
    env,
  );
};
async function run(list: ConsultantImportRow[], dryRun = false): Promise<ConsultantImportResult[]> {
  const response = await send({ dryRun, rows: list });
  expect(response.status).toBe(200);
  return consultantImportResponseSchema.parse(await response.json()).data;
}
const statuses = (results: ConsultantImportResult[]) => results.map(({ status }) => status);
const messages = (result?: ConsultantImportResult) =>
  result?.issues.map(({ field, message }) => `${field}: ${message}`).join(" | ");
const count = async (table: string, where = "1 = 1") =>
  (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).first<{ n: number }>())
    ?.n;
/** Pelaku ("ops") sendiri tidak dihitung. */
async function expectNothingSaved() {
  expect(await count("consultants")).toBe(0);
  expect(await count("users", "id <> 'ops'")).toBe(0);
  expect(await count("number_sequences")).toBe(0);
  expect(await count("audit_logs")).toBe(0);
}

beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: "ops" });
  await env.DB.batch(
    [
      ["o-asal", "class_origin", "asal", 1],
      ["o-angkatan", "batch", "angkatan", 1],
      ["o-pajak", "expertise", "pajak", 1],
      ["o-sdm", "expertise", "sdm", 1],
      ["o-lama", "expertise", "lama", 0],
      ["o-ritel", "business_sector", "ritel", 1],
    ].map(([id, set, code, active]) =>
      env.DB.prepare(
        `INSERT INTO master_options (id, set_key, code, label, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, 0)`,
      ).bind(id, set, code, code, active),
    ),
  );
});

describe("menyimpan", () => {
  it("membuat akun nonaktif, peran, profil, kode berurutan, dan audit", async () => {
    const results = await run([row(1), row(2)]);
    expect(results).toEqual([
      { status: "imported", code: "CIC-K-0001", issues: [] },
      { status: "imported", code: "CIC-K-0002", issues: [] },
    ]);
    const saved = await env.DB.prepare(
      `SELECT u.email, u.realm, u.status, u.google_sub, u.phone_e164, c.code, c.nickname,
         c.is_available, c.is_hidden_on_landing, c.archived_at,
         (SELECT group_concat(role_id) FROM user_roles WHERE user_id = u.id) AS roles,
         (SELECT COUNT(*) FROM consultant_options WHERE consultant_id = c.id) AS options,
         (SELECT COUNT(*) FROM consultant_service_areas WHERE consultant_id = c.id) AS areas
       FROM consultants c JOIN users u ON u.id = c.user_id ORDER BY c.code LIMIT 1`,
    ).first();
    expect(saved).toEqual({
      email: "orang1@contoh.test",
      realm: "internal",
      status: "disabled",
      google_sub: null,
      phone_e164: "+6281200000001",
      code: "CIC-K-0001",
      nickname: "O1",
      is_available: 1,
      is_hidden_on_landing: 0,
      archived_at: null,
      roles: "role-consultant",
      options: 3,
      areas: 2,
    });
    const audits = await env.DB.prepare(
      "SELECT action, actor_user_id AS actor, metadata_json AS json FROM audit_logs ORDER BY id",
    ).all<{ action: string; actor: string; json: string }>();
    expect(audits.results.map(({ action }) => action)).toEqual([
      "user.created",
      "consultant.created",
      "user.created",
      "consultant.created",
      "consultant.imported",
    ]);
    expect(new Set(audits.results.map(({ actor }) => actor))).toEqual(new Set(["ops"]));
    expect(JSON.parse(audits.results.at(-1)?.json ?? "")).toEqual({ created: 2 });
    expect(JSON.stringify(audits.results)).not.toMatch(/contoh\.test|62812|Orang/);
  });

  it("dryRun memeriksa tanpa menulis apa pun", async () => {
    expect(statuses(await run(rows(3), true))).toEqual(["ready", "ready", "ready"]);
    await expectNothingSaved();
  });

  it("satu baris gagal menahan seluruh potongan, tanpa menghabiskan nomor kode", async () => {
    const results = await run([row(1), row(2, { cityCode: "9999" }), row(3)]);
    expect(statuses(results)).toEqual(["ready", "failed", "ready"]);
    await expectNothingSaved();
    expect((await run([row(1)]))[0]?.code).toBe("CIC-K-0001");
  });
});

describe("aman diulang", () => {
  it("permintaan yang sama dilaporkan sudah ada, tanpa tulisan baru", async () => {
    await run(rows(3));
    const before = await count("audit_logs");
    const again = await run([row(1, { email: "ORANG1@contoh.test" }), row(2), row(3)]);
    expect(again.map(({ status, code }) => `${status} ${code}`)).toEqual([
      "exists CIC-K-0001",
      "exists CIC-K-0002",
      "exists CIC-K-0003",
    ]);
    expect(await count("consultants")).toBe(3);
    expect(await count("audit_logs")).toBe(before);
  });

  it("tetap sudah ada walau urutan kode berbeda atau pilihannya kini nonaktif", async () => {
    await run([row(1)]);
    await env.DB.exec("UPDATE master_options SET is_active = 0 WHERE id = 'o-pajak'");
    const same = row(1, { expertiseCodes: ["sdm", "pajak"], serviceProvinceCodes: ["31", "32"] });
    expect(statuses(await run([same]))).toEqual(["exists"]);
  });

  it("campuran: yang sudah ada dilewati, yang baru tersimpan", async () => {
    await run([row(1)]);
    const results = await run([row(2), row(1), row(3)]);
    expect(results.map(({ status, code }) => `${status} ${code}`)).toEqual([
      "imported CIC-K-0002",
      "exists CIC-K-0001",
      "imported CIC-K-0003",
    ]);
  });

  it.each<[string, Partial<ConsultantImportRow>]>([
    ["nama", { name: "Nama Lain" }],
    ["WA", { phoneE164: "+628129999999" }],
    ["panggilan", { nickname: "Lain" }],
    ["jenis kelamin", { gender: "male" }],
    ["kota", { cityCode: "3171" }],
    ["tanggal", { joinedOn: "2026-02-01" }],
    ["expertise", { expertiseCodes: ["pajak"] }],
    ["bidang", { businessSectorCodes: [] }],
    ["wilayah", { serviceProvinceCodes: ["32"] }],
    ["aktivitas", { currentActivity: "Mengajar" }],
  ])("%s berbeda: ditolak dan profil lama tidak ditimpa", async (_, change) => {
    await run([row(1)]);
    const [result] = await run([row(1, change)]);
    expect(messages(result)).toBe(
      "email: Sudah menjadi konsultan dengan data berbeda. Ubah lewat rinciannya.",
    );
    expect(await count("users", "full_name = 'Orang 1' AND phone_e164 = '+6281200000001'")).toBe(1);
    expect(await count("consultants")).toBe(1);
  });

  it("dua permintaan sama yang bersamaan hanya membuat satu kumpulan profil", async () => {
    const [left, right] = await Promise.all([run(rows(5)), run(rows(5))]);
    expect(await count("consultants")).toBe(5);
    for (const result of [...left, ...right])
      expect(["imported", "exists"]).toContain(result.status);
  });
});

describe("baris yang ditolak", () => {
  it("email akun lain tanpa profil tidak pernah ditautkan", async () => {
    await addUser({ id: "staf" });
    await addUser({ id: "anggota", realm: "member" });
    const results = await run([
      row(1, { email: "staf@contoh.test" }),
      row(2, { email: "Anggota@contoh.test" }),
    ]);
    for (const result of results)
      expect(messages(result)).toBe(
        "email: Email sudah dipakai akun lain; tautkan lewat formulir.",
      );
    expect(await count("consultants")).toBe(0);
  });

  it("WA akun lain ditolak tanpa menyebut pemiliknya", async () => {
    await run([row(1)]);
    const [result] = await run([row(2, { phoneE164: "+6281200000001" })]);
    expect(messages(result)).toBe("phoneE164: Nomor WA ini sudah dipakai akun lain.");
    expect(JSON.stringify(result)).not.toMatch(/Orang|orang1|CIC-K/);
  });

  it("email dan WA berulang di dalam potongan", async () => {
    const results = await run([
      row(1),
      row(2, { email: "ORANG1@contoh.test" }),
      row(3, { phoneE164: "+6281200000001" }),
    ]);
    expect(statuses(results)).toEqual(["ready", "failed", "failed"]);
    expect(messages(results[1])).toBe("email: Email berulang di dalam berkas.");
    expect(messages(results[2])).toBe("phoneE164: WA berulang di dalam berkas.");
  });

  it.each<[string, Partial<ConsultantImportRow>, string]>([
    ["kota", { cityCode: "9999" }, "cityCode"],
    ["provinsi", { serviceProvinceCodes: ["32", "99"] }, "serviceProvinceCodes"],
    ["asal kelas", { classOriginCode: "tidak-ada" }, "classOriginCode"],
    ["angkatan", { cohortCode: "tidak-ada" }, "cohortCode"],
    ["pilihan nonaktif", { expertiseCodes: ["pajak", "lama"] }, "expertiseCodes"],
    ["pilihan dari kelompok lain", { expertiseCodes: ["ritel"] }, "expertiseCodes"],
    ["bidang", { businessSectorCodes: ["pajak"] }, "businessSectorCodes"],
  ])("%s yang tidak sah disebutkan kolomnya", async (_, change, field) => {
    const [result] = await run([row(1, change)]);
    expect(result?.status).toBe("failed");
    expect(result?.issues.map((issue) => issue.field)).toEqual([field]);
    await expectNothingSaved();
  });

  it.each([
    ["tanpa baris", { dryRun: true, rows: [] }],
    ["melebihi satu potongan", { dryRun: true, rows: rows(CONSULTANT_IMPORT_CHUNK + 1) }],
    ["tanpa dryRun", { rows: rows(1) }],
    ["kolom tambahan", { dryRun: false, rows: [{ ...row(1), roleIds: ["role-super-admin"] }] }],
    ["catatan internal", { dryRun: false, rows: [{ ...row(1), internalNotes: "x" }] }],
    ["email salah", { dryRun: false, rows: [{ ...row(1), email: "bukan-email" }] }],
  ])("bentuk permintaan salah ditolak 400: %s", async (_, body) => {
    expect((await send(body)).status).toBe(400);
    await expectNothingSaved();
  });
});

describe("hak akses", () => {
  const body = { dryRun: false, rows: rows(1) };
  it.each<[string, Options, number]>([
    ["tanpa login", { signedIn: false }, 401],
    ["tanpa izin", { as: actorWith(["consultants.read", "all"]) }, 403],
    [
      "kelola milik sendiri saja",
      {
        as: actorWith(
          ["consultants.manage", "own"],
          ["consultants.read", "all"],
          ["consultants.private.read", "all"],
        ),
      },
      403,
    ],
    [
      "tanpa izin kontak",
      { as: actorWith(["consultants.manage", "all"], ["consultants.read", "all"]) },
      403,
    ],
    ["pengguna di layar berbeda", { expected: "orang-lain" }, 409],
  ])("%s ditolak, juga untuk dryRun", async (_, options, status) => {
    expect((await send(body, options)).status).toBe(status);
    expect((await send({ ...body, dryRun: true }, options)).status).toBe(status);
    await expectNothingSaved();
  });

  it("tanpa penanda pengguna di layar ditolak", async () => {
    expect((await send(body, { expected: null })).status).toBeGreaterThanOrEqual(400);
    await expectNothingSaved();
  });
});

describe("data berubah di antara pemeriksaan dan penyimpanan", () => {
  /** `between` berjalan tepat sebelum batch penyimpanan yang pertama. */
  function importer(between: () => Promise<unknown>) {
    const store = new D1ConsultantImportStore(env.DB, new D1ConsultantRepository(env.DB));
    return createImportConsultants({
      store: {
        loadImportReferences: (list) => store.loadImportReferences(list),
        createMany: async (entries, actor, at) => {
          await between();
          return store.createMany(entries, actor, at);
        },
      },
      newId: () => crypto.randomUUID(),
      now: () => 1,
    });
  }

  it("pilihan dinonaktifkan: seluruh potongan batal dan barisnya disebutkan", async () => {
    const results = await importer(() =>
      env.DB.exec("UPDATE master_options SET is_active = 0 WHERE id = 'o-sdm'"),
    )(operations, { dryRun: false, rows: [row(1, { expertiseCodes: ["pajak"] }), row(2)] });
    expect(statuses(results)).toEqual(["ready", "failed"]);
    await expectNothingSaved();
  });

  it("email di baris terakhir diambil orang lain: baris sebelumnya ikut batal", async () => {
    const results = await importer(() => addUser({ id: "orang3" }))(operations, {
      dryRun: false,
      rows: rows(3),
    });
    expect(statuses(results)).toEqual(["ready", "ready", "failed"]);
    expect(await count("consultants")).toBe(0);
    expect(await count("number_sequences")).toBe(0);
    expect(await count("audit_logs")).toBe(0);
  });

  it("bentrok yang sudah hilang saat diperiksa ulang tidak dilaporkan berhasil", async () => {
    const store = new D1ConsultantImportStore(env.DB, new D1ConsultantRepository(env.DB));
    const run = createImportConsultants({
      store: {
        loadImportReferences: (list) => store.loadImportReferences(list),
        createMany: async () => {
          throw new StaleVersionError();
        },
      },
      newId: () => crypto.randomUUID(),
      now: () => 1,
    });
    await expect(run(operations, { dryRun: false, rows: rows(1) })).rejects.toBeInstanceOf(
      StaleVersionError,
    );
  });
});

it("potongan penuh dengan pilihan terbanyak tetap satu batch tulis", async () => {
  const many = Array.from({ length: 20 }, (_, index) => `ahli-${index}`);
  await env.DB.batch(
    many.map((code) =>
      env.DB.prepare(
        `INSERT INTO master_options (id, set_key, code, label, created_at, updated_at)
         VALUES (?, 'expertise', ?, ?, 0, 0)`,
      ).bind(`o-${code}`, code, code),
    ),
  );
  let calls = 0;
  const written: number[] = [];
  const db = new Proxy(env.DB, {
    get(target, key) {
      if (key !== "batch") return Reflect.get(target, key).bind(target);
      return async (statements: D1PreparedStatement[]) => {
        calls++;
        const results = await target.batch(statements);
        written.push(results.reduce((sum, { meta }) => sum + (meta.rows_written ?? 0), 0));
        return results;
      };
    },
  });
  const run = createImportConsultants({
    store: new D1ConsultantImportStore(db, new D1ConsultantRepository(db)),
    newId: () => crypto.randomUUID(),
    now: () => 1,
  });
  const list = rows(CONSULTANT_IMPORT_CHUNK).map((item) => ({ ...item, expertiseCodes: many }));
  const results = await run(operations, { dryRun: false, rows: list });
  expect(new Set(statuses(results))).toEqual(new Set(["imported"]));
  expect(results.at(-1)?.code).toBe("CIC-K-0020");
  expect(calls).toBe(2);
  expect(written[0]).toBe(0);
});
