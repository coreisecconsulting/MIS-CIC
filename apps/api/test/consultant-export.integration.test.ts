import { env } from "cloudflare:workers";
import {
  type ConsultantExportPage,
  consultantExportPageSchema,
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
  type Permission,
} from "@cic/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import type { Actor } from "../src/kernel/actor";
import { addUser, clearIdentity } from "./fixtures";

const ALL: Permission[] = ["consultants.read", "consultants.export", "consultants.private.read"];
const actor = (userId = "ops", permissions = ALL): Actor => ({
  userId,
  name: userId,
  permissions: new Map(permissions.map((permission) => [permission, "all"])),
});
type Options = { as?: Actor; session?: string | null };
const send = (body: object, { as = actor(), session = "sesi-a" }: Options = {}) =>
  createApp({ resolveActor: async () => as }).request(
    "/api/v1/consultants/export",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        [EXPECTED_ACTOR_HEADER]: as.userId,
        ...(session ? { Cookie: `__Host-cic_session=${session}` } : {}),
      },
      body: JSON.stringify(body),
    },
    env,
  );
async function page(body: object, options?: Options): Promise<ConsultantExportPage> {
  const response = await send(body, options);
  expect(response.status).toBe(200);
  return consultantExportPageSchema.parse(await response.json());
}
async function expectRefused(response: Response) {
  expect(response.status).toBe(400);
  const text = await response.text();
  expect(errorResponseSchema.parse(JSON.parse(text)).error.message).toContain("Mulai ekspor");
  expect(text).not.toMatch(/contoh\.test|CIC-K/);
}
const audits = async () =>
  (
    await env.DB.prepare(
      `SELECT actor_user_id AS actor, action, entity_type AS type, entity_id AS id, metadata_json AS json
       FROM audit_logs ORDER BY id`,
    ).all<{ actor: string; action: string; type: string; id: string; json: string | null }>()
  ).results;

/** 203 profil: dua halaman penuh untuk sebuah ekspor tanpa filter. */
const TOTAL = 203;
beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: "ops" });
  await addUser({ id: "lain" });
  await env.DB.exec(
    "INSERT INTO master_options (id, set_key, code, label, created_at, updated_at) VALUES ('o', 'class_origin', 'o', 'o', 0, 0), ('b', 'batch', 'b', 'b', 0, 0), ('e', 'expertise', 'e', 'e', 0, 0)",
  );
  const numbers = `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${TOTAL})`;
  await env.DB.batch([
    env.DB.prepare(
      `${numbers} INSERT INTO users (id, realm, email, email_normalized, full_name, phone_e164, created_at, updated_at)
       SELECT 'u' || i, 'internal', 'u' || i || '@contoh.test', 'u' || i || '@contoh.test',
         'Nama ' || (i % 7), '+62812' || printf('%07d', i), 0, 0 FROM n`,
    ),
    env.DB.prepare(
      `${numbers} INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
         class_origin_option_id, cohort_option_id, joined_on, is_available,
         availability_confirmed_at, internal_notes, created_at, updated_at)
       SELECT 'c' || i, 'CIC-K-' || printf('%04d', i), 'u' || i, 'N', 'male', '3201', 'o', 'b',
         '2026-01-01', 1, 0, 'CATATAN-RAHASIA', i, 0 FROM n`,
    ),
  ]);
});
afterEach(() => vi.useRealTimers());

describe("ekspor yang sah", () => {
  it("beberapa halaman: lengkap, tanpa duplikat, dengan dua catatan yang terhubung", async () => {
    const first = await page({ sort: "name:asc" });
    expect(first.data).toHaveLength(200);
    const last = await page({ sort: "name:asc", cursor: first.nextCursor });
    expect(last.nextCursor).toBeNull();
    expect(new Set([...first.data, ...last.data].map((row) => row.code)).size).toBe(TOTAL);

    const [started, finished, ...rest] = await audits();
    expect(rest).toEqual([]);
    expect(started).toMatchObject({ actor: "ops", action: "consultant.exported" });
    expect(finished).toEqual({
      actor: "ops",
      action: "consultant.export-finished",
      type: "consultant-export",
      id: started?.id,
      json: null,
    });
    expect(JSON.parse(started?.json ?? "")).toEqual({
      secret: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      includesContacts: true,
      hasSearch: false,
      filters: { availability: "available", status: "active" },
      sort: "name:asc",
      matchedRows: TOTAL,
      singlePage: false,
    });
  });

  it("satu halaman: satu catatan saja", async () => {
    const { nextCursor } = await page({ q: "CIC-K-0007", classOrigin: "o", province: "32" });
    expect(nextCursor).toBeNull();
    const all = await audits();
    expect(all).toHaveLength(1);
    expect(JSON.parse(all[0]?.json ?? "")).toMatchObject({
      hasSearch: true,
      filters: { province: "32", classOrigin: "o" },
      matchedRows: 1,
      singlePage: true,
    });
  });

  it("hasil kosong tetap tercatat dengan nol profil", async () => {
    expect((await page({ q: "tidak-ada-yang-cocok" })).data).toEqual([]);
    const all = await audits();
    expect(all).toHaveLength(1);
    expect(JSON.parse(all[0]?.json ?? "")).toMatchObject({ matchedRows: 0, singlePage: true });
  });

  it("mengulang halaman yang sama memberi data yang sama tanpa catatan tambahan", async () => {
    const { nextCursor: cursor } = await page({});
    const once = await page({ cursor });
    expect(await page({ cursor })).toEqual(once);
    expect((await audits()).map((audit) => audit.action)).toEqual([
      "consultant.exported",
      "consultant.export-finished",
    ]);
  });

  it("susunan JSON, spasi tepi, dan nilai bawaan yang ditulis eksplisit tidak membatalkan ekspor", async () => {
    const { nextCursor: cursor } = await page({ q: "nama" });
    const same = {
      cursor,
      status: "active",
      sort: "code:asc",
      availability: "available",
      q: " nama ",
    };
    expect((await page(same)).data).toHaveLength(TOTAL - 200);
  });
});

describe("satu catatan tidak membuka ekspor lain", () => {
  it.each([
    ["pencarian", { q: "" }],
    ["provinsi", { province: "32" }],
    ["asal kelas", { classOrigin: "o" }],
    ["expertise", { expertise: "e" }],
    ["ketersediaan", { availability: "all" }],
    ["arsip", { status: "archived" }],
    ["urutan", { sort: "createdAt:desc" }],
  ])("%s diganti", async (_, change) => {
    const { nextCursor: cursor } = await page({ q: "nama" });
    await expectRefused(await send({ q: "nama", ...change, cursor }));
    expect(await audits()).toHaveLength(1);
  });

  it("ekspor kosong tidak bisa dipakai untuk mengambil semua data (temuan tinjauan)", async () => {
    await page({ q: "tidak-ada-yang-cocok" });
    const [start] = await audits();
    const cursor = { code: "CIC-K-0001", exportId: start?.id, proof: "A".repeat(43) };
    await expectRefused(await send({ cursor }));
    await expectRefused(await send({ q: "tidak-ada-yang-cocok", cursor }));
  });

  it("tanda tangan atau ID dari ekspor lain, dan rahasia dari catatan audit, ditolak", async () => {
    const one = (await page({})).nextCursor;
    const two = (await page({})).nextCursor;
    const { secret } = JSON.parse((await audits())[0]?.json ?? "");
    expect(JSON.stringify(one)).not.toContain(secret);
    for (const cursor of [
      { ...one, proof: two?.proof },
      { ...one, exportId: two?.exportId },
      { ...one, exportId: crypto.randomUUID() },
      { ...one, proof: secret },
    ])
      await expectRefused(await send({ cursor }));
  });

  it("pengguna lain dan sesi lain dari pengguna yang sama ditolak", async () => {
    const { nextCursor: cursor } = await page({});
    await expectRefused(await send({ cursor }, { as: actor("lain") }));
    await expectRefused(await send({ cursor }, { session: "sesi-b" }));
    expect((await page({ cursor })).data).toHaveLength(TOTAL - 200);
  });

  it("tanpa token sesi ditolak sebelum ada data atau catatan", async () => {
    expect((await send({}, { session: null })).status).toBe(401);
    expect(await audits()).toEqual([]);
  });

  it("berlaku tepat 15 menit sejak dimulai, tidak diperpanjang oleh halaman lanjutan", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_800_000_000_000 });
    const { nextCursor: cursor } = await page({});
    vi.setSystemTime(1_800_000_000_000 + 15 * 60_000);
    await page({ cursor });
    vi.setSystemTime(1_800_000_000_000 + 15 * 60_000 + 1);
    await expectRefused(await send({ cursor }));
  });

  it.each([
    [{ code: "CIC-K-0001", auditId: 1 }],
    [{ code: "CIC-K-0001", exportId: "x", proof: "A".repeat(43) }],
    [{ code: "salah", exportId: "019b0000-0000-7000-8000-000000000001", proof: "A".repeat(43) }],
  ])("bentuk posisi yang salah ditolak: %o", async (cursor) => {
    expect((await send({ cursor })).status).toBe(400);
  });
});

describe("izin diperiksa ulang di setiap halaman", () => {
  it.each([
    ["ekspor", ["consultants.read", "consultants.private.read"], 403],
    ["baca", ["consultants.export", "consultants.private.read"], 403],
    ["kolom pribadi", ["consultants.read", "consultants.export"], 400],
  ] as [string, Permission[], number][])("%s dicabut di tengah", async (_, permissions, status) => {
    const { nextCursor: cursor } = await page({});
    const response = await send({ cursor }, { as: actor("ops", permissions) });
    expect(response.status).toBe(status);
    expect(await response.text()).not.toMatch(/contoh\.test|CIC-K-/);
  });

  it("hak kontak yang bertambah di tengah juga membatalkan", async () => {
    const limited = actor("ops", ["consultants.read", "consultants.export"]);
    const first = await page({}, { as: limited });
    expect(first.includesContacts).toBe(false);
    await expectRefused(await send({ cursor: first.nextCursor }));
    expect(JSON.parse((await audits())[0]?.json ?? "")).toMatchObject({ includesContacts: false });
  });
});

it("catatan audit tidak memuat isi pencarian, kontak, catatan, token, atau kunci", async () => {
  const searches = ["u7@contoh.test", "+628120000007", "Nama 3"];
  const keys: string[] = [];
  for (const q of searches) await page({ q }, { session: "TOKEN-SESI" });
  keys.push((await page({}, { session: "TOKEN-SESI" })).nextCursor?.proof ?? "");
  const stored = JSON.stringify(await audits());
  for (const secret of [
    ...searches,
    ...keys,
    "contoh.test",
    "62812",
    "RAHASIA",
    "TOKEN-SESI",
    "CIC-K-",
  ])
    expect(stored).not.toContain(secret);
});

describe("posisi halaman hanya dari server", () => {
  const finished = async () =>
    (await audits()).filter(({ action }) => action === "consultant.export-finished");

  it.each(["CIC-K-9999", "CIC-K-0001", "CIC-K-0199", "CIC-K-0203"])(
    "posisi %s yang tidak diterbitkan ditolak dan tidak tercatat selesai",
    async (code) => {
      const { nextCursor } = await page({});
      expect(nextCursor?.code).toBe("CIC-K-0200");
      await expectRefused(await send({ cursor: { ...nextCursor, code } }));
      expect(await finished()).toEqual([]);
      await page({ cursor: nextCursor });
      expect(await finished()).toHaveLength(1);
    },
  );

  it("tiga halaman: posisi kedua baru ada setelah halaman kedua, dan selesai hanya di akhir", async () => {
    const numbers =
      "WITH RECURSIVE n(i) AS (SELECT 204 UNION ALL SELECT i + 1 FROM n WHERE i < 450)";
    await env.DB.batch([
      env.DB.prepare(
        `${numbers} INSERT INTO users (id, realm, email, email_normalized, full_name, created_at, updated_at)
         SELECT 'u' || i, 'internal', 'u' || i, 'u' || i, 'N', 0, 0 FROM n`,
      ),
      env.DB.prepare(
        `${numbers} INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
           class_origin_option_id, cohort_option_id, joined_on, is_available,
           availability_confirmed_at, created_at, updated_at)
         SELECT 'c' || i, 'CIC-K-' || printf('%04d', i), 'u' || i, 'N', 'male', '3201', 'o', 'b',
           '2026-01-01', 1, 0, i, 0 FROM n`,
      ),
    ]);
    const first = await page({});
    const second = await page({ cursor: first.nextCursor });
    expect(second.nextCursor?.code).toBe("CIC-K-0400");
    expect(second.nextCursor?.proof).not.toBe(first.nextCursor?.proof);
    await expectRefused(
      await send({ cursor: { ...second.nextCursor, proof: first.nextCursor?.proof } }),
    );
    expect(await finished()).toEqual([]);
    // Mengulang halaman tengah dan akhir tetap sah dan tidak menambah catatan.
    expect(await page({ cursor: first.nextCursor })).toEqual(second);
    await page({ cursor: second.nextCursor });
    await page({ cursor: second.nextCursor });
    expect(await finished()).toHaveLength(1);
  });
});

describe("pencarian terikat persis seperti yang dipakai database", () => {
  const nfc = "\u00c9";
  it.each([
    ["huruf beraksen lain besar kecilnya", nfc, "\u00e9"],
    ["bentuk Unicode terurai", nfc, "E\u0301"],
    ["huruf ASCII lain besar kecilnya", "nama", "NAMA"],
    ["huruf I Turki", "\u0130", "i\u0307"],
  ])("%s ditolak", async (_, original, other) => {
    await env.DB.prepare("UPDATE users SET full_name = 'nama ' || ? || full_name WHERE id <> 'ops'")
      .bind(original)
      .run();
    const { nextCursor: cursor } = await page({ q: original });
    expect(cursor).not.toBeNull();
    await expectRefused(await send({ q: other, cursor }));
    expect((await page({ q: original, cursor })).data).toHaveLength(TOTAL - 200);
  });
});

describe("nilai filter di catatan audit", () => {
  it.each([
    ["mirip nomor WA", { classOrigin: "628120000007" }, "classOrigin"],
    ["email", { expertise: "budi@contoh.test" }, "expertise"],
    ["ID dari kelompok lain", { expertise: "o" }, "expertise"],
    ["provinsi yang tidak ada", { province: "99" }, "province"],
  ])("%s ditolak tanpa data dan tanpa catatan", async (_, filter, field) => {
    const response = await send(filter);
    expect(response.status).toBe(400);
    const { error } = errorResponseSchema.parse(await response.json());
    expect(error.fields).toEqual({ [field]: "Pilihan ini tidak dikenal." });
    expect(await audits()).toEqual([]);
  });

  it("hanya isian yang ditentukan yang tersimpan, dan nilainya ID yang memang ada", async () => {
    await page({ province: "32", classOrigin: "o", expertise: "e", q: "x" });
    const stored = JSON.parse((await audits())[0]?.json ?? "");
    expect(Object.keys(stored).sort()).toEqual([
      "filters",
      "hasSearch",
      "includesContacts",
      "matchedRows",
      "secret",
      "singlePage",
      "sort",
    ]);
    expect(stored.filters).toEqual({
      availability: "available",
      status: "active",
      province: "32",
      classOrigin: "o",
      expertise: "e",
    });
  });
});
