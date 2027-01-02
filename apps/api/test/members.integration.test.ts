import { env } from "cloudflare:workers";
import {
  EXPECTED_ACTOR_HEADER,
  type MemberPage,
  memberFilterOptionsResponseSchema,
  memberPageSchema,
  REQUEST_MAX_BYTES,
} from "@cic/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { hashToken } from "../src/modules/identity/application/tokens";
import { memberStatements } from "../src/modules/identity/infrastructure/d1-member-directory";
import { errorOf, prepareClients, type Role, request, requestRacing } from "./client-api";

const sql = (query: string, ...values: unknown[]) => env.DB.prepare(query).bind(...values);
const rowsOf = async (query: string, ...values: unknown[]) =>
  (await sql(query, ...values).all<Record<string, unknown>>()).results;

type Sample = {
  n: number;
  name?: string;
  listKey?: string;
  at?: number;
  city?: string | null;
  phone?: string | null;
  business?: string | null;
  sector?: string | null;
  status?: "active" | "disabled";
};
/** ID-nya sengaja UUIDv7 berurutan, seperti yang dibuat aplikasi. */
const idOf = (n: number, kind = 0) =>
  `01a2bb00-0000-7${kind}00-8000-${String(n).padStart(12, "0")}`;
async function addMember({ n, ...sample }: Sample) {
  const userId = idOf(n, 1);
  await env.DB.batch([
    sql(
      `INSERT INTO users (id, realm, email, email_normalized, full_name, phone_e164, status, created_at, updated_at)
       VALUES (?1, 'member', ?2, ?2, ?3, ?4, ?5, 1, 1)`,
      userId,
      `surel${n}@rahasia.test`,
      sample.name ?? `Member ${n}`,
      sample.phone === undefined ? `+62812000000${String(n).padStart(2, "0")}` : sample.phone,
      sample.status ?? "active",
    ),
    sql(
      "INSERT INTO user_roles (user_id, role_id, granted_at) VALUES (?, 'role-member', 1)",
      userId,
    ),
    // Seperti Member sungguhan: tanpa persetujuan, akunnya tidak boleh diaktifkan.
    sql(
      `INSERT INTO consent_records (id, user_id, purpose, policy_version, granted_at)
       VALUES (?, ?, 'service_processing', 'uji', 1)`,
      `consent-${n}`,
      userId,
    ),
    sql(
      `INSERT INTO members (id, user_id, list_key, city_code, district_name, business_name,
         business_sector_option_id, business_address, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'Kecamatan Rahasia', ?, ?, 'Jalan Rahasia', ?, 1)`,
      idOf(n),
      userId,
      sample.listKey ?? crypto.randomUUID().replaceAll("-", ""),
      sample.city === undefined ? "3201" : sample.city,
      sample.business === undefined ? `Usaha ${n}` : sample.business,
      sample.sector === undefined ? "bidang" : sample.sector,
      sample.at ?? Date.parse("2026-12-27T18:00:00Z"),
    ),
  ]);
  return { id: idOf(n), userId };
}
const empty = { city: null, phone: null, business: null, sector: null };

const search = (role: Role | null, body: object = {}) =>
  request(role, "POST", "/members/search", body);
const found = async (role: Role, body: object = {}): Promise<MemberPage> => {
  const response = await search(role, body);
  expect(response.status, await response.clone().text()).toBe(200);
  return memberPageSchema.parse(await response.json());
};
const namesOf = async (role: Role, body: object = {}) =>
  (await found(role, body)).data.map(({ name }) => name);
const change = (role: Role | null, id: string, action: "disable" | "enable", version = 1) =>
  request(role, "POST", `/members/${id}/${action}`, { version });
/** Membuka profilnya dengan sesi milik member itu. */
async function signIn(userId: string) {
  const token = `sesi-${userId}`;
  const now = Date.now();
  await sql(
    "INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
    await hashToken(token),
    userId,
    now,
    now,
    now + 3_600_000,
  ).run();
  return async () =>
    (
      await createApp().request(
        "/api/v1/portal/profile",
        { headers: { Cookie: `__Host-cic_session=${token}`, [EXPECTED_ACTOR_HEADER]: userId } },
        env,
      )
    ).status;
}
const stateOf = async (userId: string) => ({
  user: await rowsOf("SELECT * FROM users WHERE id = ?", userId),
  sessions: await rowsOf("SELECT * FROM sessions WHERE user_id = ?", userId),
  audits: await rowsOf("SELECT action FROM audit_logs WHERE action LIKE 'member.%'"),
});

beforeEach(async () => {
  await env.DB.batch(
    [
      "DELETE FROM consent_records",
      "DELETE FROM service_case_history",
      "DELETE FROM service_cases",
      "DELETE FROM members",
      "DELETE FROM audit_logs",
      "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE realm = 'member')",
      "DELETE FROM user_roles WHERE role_id = 'role-member'",
      "DELETE FROM users WHERE realm = 'member'",
    ].map((query) => sql(query)),
  );
  await prepareClients();
});

const CENTRAL = ["super-admin", "operations", "management"] as Role[];

describe("siapa melihat apa", () => {
  it("penulisan profil usaha memerlukan sesi Member", async () => {
    const input = { businessAddress: "Jalan Contoh" };
    expect((await request(null, "PATCH", "/portal/profile", input)).status).toBe(401);
    expect((await request("marketing", "PATCH", "/portal/profile", input)).status).toBe(403);
  });

  it("Tim Pusat melihat data lengkap; tanpa login 401, dan peran lain 403", async () => {
    await addMember({ n: 1 });
    for (const role of CENTRAL)
      expect(await found(role)).toEqual({
        view: "full",
        data: [
          {
            id: idOf(1),
            version: 1,
            name: "Member 1",
            email: "surel1@rahasia.test",
            phoneE164: "+6281200000001",
            businessName: "Usaha 1",
            sector: "Perdagangan",
            businessAddress: "Jalan Rahasia",
            districtName: "Kecamatan Rahasia",
            city: expect.any(String),
            province: "Jawa Barat",
            status: "active",
            // 18.00 UTC sudah tanggal berikutnya di WIB.
            registeredOn: "2026-12-28",
          },
        ],
        meta: { page: 1, pageSize: 25, total: 1 },
      });
    expect((await search(null)).status).toBe(401);
    for (const role of ["qa", "consultant"] as Role[]) {
      expect((await search(role)).status).toBe(403);
      expect((await request(role, "GET", "/members/filter-options")).status).toBe(403);
    }
  });

  it("Marketing hanya menerima kolom yang diizinkan, tanpa pengenal atau waktu (M14)", async () => {
    await addMember({ n: 1 });
    const text = await (await search("marketing")).text();
    expect(JSON.parse(text)).toEqual({
      view: "limited",
      data: [
        {
          name: "Member 1",
          phoneE164: "+6281200000001",
          businessName: "Usaha 1",
          sector: "Perdagangan",
          city: expect.any(String),
          province: "Jawa Barat",
          status: "active",
        },
      ],
      meta: { page: 1, pageSize: 25, total: 1 },
    });
    expect(text).not.toMatch(/ahasia|01a2bb00|version|listKey|registeredOn|complete/);
  });

  it("kolom terlarang tidak dibaca, dicari, disaring, atau dihitung untuk Marketing (M14)", () => {
    const input = {
      page: 1,
      pageSize: 25,
      q: "0812 kata",
      province: "32",
      sector: "bidang",
      status: "active",
      sort: "name:asc",
    } as const;
    const { rows, total } = memberStatements(input, "limited");
    const forbidden =
      /email|district|address|created_at|updated_at|last_login|version|m\.id|u\.id,|rowid/;
    expect(rows.sql).not.toMatch(forbidden);
    expect(total.sql).not.toMatch(forbidden);
    // `list_key` hanya untuk mengurutkan.
    expect(rows.sql.match(/list_key/g)).toHaveLength(2);
    expect(rows.sql.replaceAll(/ORDER BY [^\n]*list_key/g, "")).not.toContain("list_key");
    expect(memberStatements(input, "full").rows.sql).toMatch(/u\.email.*m\.district_name/s);
  });

  it("mencari dengan data terlarang tidak menemukan apa pun, juga di jumlahnya (M14)", async () => {
    await addMember({ n: 1 });
    for (const q of ["surel1", "Kecamatan Rahasia"]) {
      expect((await found("operations", { q })).meta.total).toBe(1);
      expect(await found("marketing", { q })).toMatchObject({ data: [], meta: { total: 0 } });
    }
    for (const q of ["Jalan Rahasia", idOf(1)])
      expect((await found("marketing", { q })).meta.total).toBe(0);
  });

  it("urutan waktu daftar 403 bagi Marketing; saringan dan urutan lain 400 bagi semua", async () => {
    await addMember({ n: 1, name: "Lama", at: 1 });
    await addMember({ n: 2, name: "Baru", at: 2 });
    expect((await search("marketing", { sort: "createdAt:desc" })).status).toBe(403);
    expect(await namesOf("operations", { sort: "createdAt:desc" })).toEqual(["Baru", "Lama"]);
    for (const role of ["marketing", "super-admin"] as Role[])
      for (const body of [
        { sort: "createdAt:asc" },
        { sort: "listKey:asc" },
        { sort: "id:asc" },
        { id: idOf(1) },
        { listKey: "a" },
        { cursor: "a" },
        { from: "2026-12-01" },
        { complete: "false" },
        { email: "surel1" },
        { pageSize: 1000 },
      ])
        expect((await search(role, body)).status, JSON.stringify(body)).toBe(400);
  });

  it("nama sama: urutannya mengikuti list_key, bukan waktu atau ID, tanpa hilang atau ganda (M16)", async () => {
    const keys = Array.from({ length: 23 }, () => crypto.randomUUID().replaceAll("-", ""));
    for (const [n, listKey] of keys.entries())
      await addMember({
        n,
        name: "Nama Sama",
        listKey,
        at: 1000 + n,
        phone: `+62811${String(n).padStart(6, "0")}`,
      });
    const expected = keys
      .map((key, n) => ({ key, phone: `+62811${String(n).padStart(6, "0")}` }))
      .sort((a, b) => (a.key < b.key ? -1 : 1))
      .map(({ phone }) => phone);
    for (const role of ["marketing", "operations"] as Role[]) {
      const seen: (string | null)[] = [];
      for (const page of [1, 2, 3])
        seen.push(
          ...(await found(role, { page, pageSize: 10 })).data.map(({ phoneE164 }) => phoneE164),
        );
      expect(seen).toEqual(expected);
    }
  });

  it("profil kosong tetap tampil, tanpa tanda kelengkapan", async () => {
    await addMember({ n: 1, ...empty });
    expect((await found("marketing")).data).toEqual([
      {
        name: "Member 1",
        phoneE164: null,
        businessName: null,
        sector: null,
        city: null,
        province: null,
        status: "active",
      },
    ]);
    expect((await found("operations")).data[0]).toMatchObject({ phoneE164: null, city: null });
  });

  it("mencari dan menyaring dengan data yang diizinkan", async () => {
    await addMember({ n: 1, name: "Andi", business: "Toko Roti" });
    await addMember({ n: 2, name: "Budi", city: "3171", sector: null, status: "disabled" });
    await addMember({ n: 3, name: "Citra", ...empty });
    for (const role of ["marketing", "operations"] as Role[]) {
      expect(await namesOf(role)).toEqual(["Andi", "Budi", "Citra"]);
      expect(await namesOf(role, { q: "ROTI" })).toEqual(["Andi"]);
      expect(await namesOf(role, { q: "0812-0000-0002" })).toEqual(["Budi"]);
      expect(await namesOf(role, { q: "%" })).toEqual([]);
      expect(await namesOf(role, { province: "32" })).toEqual(["Andi"]);
      expect(await namesOf(role, { sector: "bidang" })).toEqual(["Andi"]);
      expect(await namesOf(role, { status: "disabled" })).toEqual(["Budi"]);
      expect((await found(role, { status: "active", pageSize: 10 })).meta.total).toBe(2);
      const options = await request(role, "GET", "/members/filter-options");
      expect(memberFilterOptionsResponseSchema.parse(await options.json()).data).toEqual({
        sectors: [{ id: "bidang", label: "Perdagangan" }],
      });
    }
  });

  it("akun internal tidak pernah ikut", async () => {
    expect((await found("super-admin")).meta.total).toBe(0);
  });
});

describe("menonaktifkan dan mengaktifkan", () => {
  it("menonaktifkan mengakhiri semua sesinya, dan mengaktifkan tidak menghidupkannya", async () => {
    const { id, userId } = await addMember({ n: 1 });
    const other = await addMember({ n: 2 });
    const [mine, others] = [await signIn(userId), await signIn(other.userId)];
    expect([await mine(), await others()]).toEqual([200, 200]);

    const response = await change("operations", id, "disable");
    expect(await response.json()).toEqual({ data: { id, version: 2 } });
    expect([await mine(), await others()]).toEqual([401, 200]);

    expect((await change("super-admin", id, "enable", 2)).status).toBe(200);
    expect(await mine()).toBe(401);
    expect((await stateOf(userId)).user[0]).toMatchObject({ status: "active", version: 3 });
    expect(
      await rowsOf(
        "SELECT action, actor_user_id, entity_type, entity_id, metadata_json FROM audit_logs WHERE action LIKE 'member.%' ORDER BY id",
      ),
    ).toEqual(
      [
        ["member.disabled", "operations"],
        ["member.enabled", "super-admin"],
      ].map(([action, actor_user_id]) => ({
        action,
        actor_user_id,
        entity_type: "member",
        entity_id: id,
        metadata_json: null,
      })),
    );
  });

  it("sesi yang tertinggal pada akun nonaktif ikut dicabut saat diaktifkan", async () => {
    const { id, userId } = await addMember({ n: 1, status: "disabled" });
    const open = await signIn(userId);
    expect(await open()).toBe(401);
    expect((await change("operations", id, "enable")).status).toBe(200);
    expect(await open()).toBe(401);
  });

  it("audit gagal: status, versi, dan sesinya tidak berubah", async () => {
    const { id, userId } = await addMember({ n: 1 });
    const open = await signIn(userId);
    const before = await stateOf(userId);
    await sql(
      `CREATE TRIGGER uji_audit_gagal BEFORE INSERT ON audit_logs WHEN NEW.action = 'member.disabled'
       BEGIN SELECT RAISE(ABORT, 'uji'); END`,
    ).run();
    try {
      expect((await change("operations", id, "disable")).status).toBe(500);
    } finally {
      await sql("DROP TRIGGER uji_audit_gagal").run();
    }
    expect(await stateOf(userId)).toEqual(before);
    expect(await open()).toBe(200);
  });

  it("dua tindakan bersamaan: satu 200, satu 409, satu catatan", async () => {
    const { id, userId } = await addMember({ n: 1 });
    const results = await Promise.all([
      change("operations", id, "disable"),
      change("super-admin", id, "disable"),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await stateOf(userId)).audits).toHaveLength(1);
  });

  it.each([
    ["status", "UPDATE users SET status = 'disabled', version = version + 1 WHERE id = ?"],
    ["profil", "UPDATE users SET full_name = 'Lain', version = version + 1 WHERE id = ?"],
  ])("didahului perubahan %s tepat sebelum disimpan: 409 tanpa jejak", async (_, rival) => {
    const { id, userId } = await addMember({ n: 1 });
    const response = await requestRacing(
      sql(rival, userId),
      "POST",
      `/members/${id}/disable`,
      { version: 1 },
      { size: 4 },
    );
    expect((await errorOf(response)).code).toBe("STALE_VERSION");
    expect((await stateOf(userId)).audits).toEqual([]);
  });

  it("ditolak tanpa mengubah apa pun", async () => {
    const { id, userId } = await addMember({ n: 1 });
    const before = await stateOf(userId);
    const statuses = async (attempts: Promise<Response>[]) =>
      (await Promise.all(attempts)).map(({ status }) => status);
    expect(
      await statuses([
        change(null, id, "disable"),
        change("management", id, "disable"),
        change("marketing", id, "disable"),
        change("consultant", id, "disable"),
        change("operations", id, "enable"),
        change("operations", id, "disable", 9),
        change("operations", "tidak-ada", "disable"),
        // ID akun, dan akun internal, bukan ID member.
        change("operations", userId, "disable"),
        change("operations", "marketing", "disable"),
        request("operations", "POST", `/members/${id}/disable`, { version: 1, status: "active" }),
        request(
          "operations",
          "POST",
          `/members/${id}/disable`,
          { version: 1 },
          {
            [EXPECTED_ACTOR_HEADER]: "super-admin",
          },
        ),
      ]),
    ).toEqual([401, 403, 403, 403, 422, 409, 404, 404, 404, 400, 409]);
    expect(await stateOf(userId)).toEqual(before);
  });
});

it("isi pencarian tidak pernah masuk catatan server atau pesan galat (M17)", async () => {
  const secret = "Sintetis Rahasia";
  await addMember({ n: 1, name: secret, phone: "+628999000111" });
  const logs = (["info", "warn", "error", "log"] as const).map((level) =>
    vi.spyOn(console, level).mockImplementation(() => {}),
  );
  const broken = new Proxy(env.DB, {
    get(target, name) {
      const value = Reflect.get(target, name);
      if (name === "batch")
        return async () => {
          throw new Error(`gagal membaca ${secret}`);
        };
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  const send = (role: Role, body: object, headers = {}, DB: D1Database = env.DB) =>
    createApp().request(
      "/api/v1/members/search",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Sec-Fetch-Site": "same-origin",
          Cookie: `__Host-cic_session=sesi-${role}`,
          [EXPECTED_ACTOR_HEADER]: role,
          ...headers,
        },
        body: JSON.stringify(body),
      },
      { ...env, DB },
    );
  const responses: Response[] = [];
  for (const q of [secret, "+628999000111", "surel1@rahasia.test"])
    responses.push(
      await send("marketing", { q }),
      await send("marketing", { q, sort: q }),
      await send("marketing", { q }, { Cookie: "" }),
      await send("marketing", { q, sort: "createdAt:desc" }),
      await send("marketing", { q }, { [EXPECTED_ACTOR_HEADER]: "lain" }),
      await send("marketing", { q, isi: "x".repeat(REQUEST_MAX_BYTES) }),
      await send("marketing", { q }, {}, broken),
    );
  const written = JSON.stringify(logs.flatMap((log) => log.mock.calls));
  for (const log of logs) log.mockRestore();
  expect(responses.map(({ status }) => status).slice(0, 7)).toEqual([
    200, 400, 401, 403, 409, 413, 500,
  ]);
  expect(written).toContain("/members/search");
  expect(written).not.toMatch(/Sintetis|628999000111|rahasia\.test/);
  for (const response of responses.filter(({ status }) => status !== 200))
    expect(await response.text()).not.toMatch(/Sintetis|628999000111|rahasia\.test/);
});
