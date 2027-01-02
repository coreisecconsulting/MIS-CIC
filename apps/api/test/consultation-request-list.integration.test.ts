import { env } from "cloudflare:workers";
import {
  type ConsultationRequestSearch,
  consultationRequestPageSchema,
  consultationRequestSearchSchema,
  permissionSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { requestListStatements } from "../src/modules/clients/infrastructure/d1-consultation-request-list";
import { hashToken } from "../src/modules/identity/application/tokens";
import { customRole, errorOf, prepareClients, ROLES, type Role, request } from "./client-api";
import { addClient, sql } from "./client-fixtures";
import { addUser } from "./fixtures";

const PATH = "/consultation-requests/search";
const SECRET = "RAHASIA-JAWABAN";
/** Penanda unik per test: klien dan pengajuan tidak bisa dihapus. */
let tag = "";
let sequence = 0;
/** Hanya dua izin yang diwajibkan, tanpa izin lain yang kebetulan dimiliki peran bawaan. */
const GRANTS = { "clients.read": "all", "consultation-requests.read": "all" } as const;
let reader: Role;

type Sent = { program?: string; status?: string; at?: number };
/** Satu member dengan kliennya dan pengajuannya, terlama lebih dulu. */
async function addRequests(sent: Sent[], client: Record<string, unknown> = {}) {
  sequence += 1;
  const member = `anggota-${sequence}`;
  await addUser({ id: member, realm: "member", roles: ["role-member"] });
  await sql(
    "INSERT INTO members (id, user_id, created_at, updated_at) VALUES (?, ?, 1, 1)",
    member,
    member,
  ).run();
  const clientId = await addClient({
    business_name: `Usaha ${tag}`,
    owner_name: "Pemilik Rahasia",
    member_id: member,
    created_by: member,
    ...client,
  });
  const ids: string[] = [];
  for (const { program = "ibc", status = "submitted", at = 1 } of sent) {
    sequence += 1;
    const id = `pengajuan-${String(sequence).padStart(5, "0")}`;
    await sql(
      `INSERT INTO consultation_requests (id, member_id, client_id, program_id, form_version, status,
         idempotency_key, created_at, updated_at)
       SELECT ?, ?, ?, id, 'contoh', ?, ?, ?, ? FROM programs WHERE key = ?`,
      id,
      member,
      clientId,
      status,
      id,
      at,
      at,
      program,
    ).run();
    for (const section of ["goals", "finance", "sharia"])
      await sql(
        "INSERT INTO consultation_request_answers (request_id, section_key, answers_json) VALUES (?, ?, ?)",
        id,
        section,
        JSON.stringify({ isi: SECRET }),
      ).run();
    ids.push(id);
  }
  return { clientId, ids };
}
const search = async (body: Partial<ConsultationRequestSearch> = {}, role: Role = reader) => {
  const response = await request(role, "POST", PATH, { q: tag, ...body });
  expect(response.status, await response.clone().text()).toBe(200);
  return consultationRequestPageSchema.parse(await response.json());
};
const idsOf = async (body: Partial<ConsultationRequestSearch>) =>
  (await search(body)).data.map(({ id }) => id);

beforeEach(async () => {
  await prepareClients();
  reader = await customRole(GRANTS);
  tag = `T${crypto.randomUUID().slice(0, 8)}`;
});

describe("isi daftar", () => {
  it("memuat setiap pengajuan member beserta kliennya, terbaru lebih dulu", async () => {
    const { clientId, ids } = await addRequests([
      { program: "initial_consultation", at: Date.UTC(2026, 11, 30) },
      { program: "ibc", at: Date.UTC(2026, 11, 31) },
    ]);
    const { data, meta } = await search();
    expect(meta).toEqual({ page: 1, pageSize: 25, total: 2 });
    expect(data.map(({ id }) => id)).toEqual([...ids].reverse());
    expect(data[0]).toEqual({
      id: ids[1],
      programName: "Initial Business Check",
      status: "submitted",
      createdAt: "2026-12-31T00:00:00.000Z",
      client: {
        id: clientId,
        code: expect.stringMatching(/^CIC-C-/),
        businessName: `Usaha ${tag}`,
        stageLabel: "Lead masuk",
        status: "prospect",
        isArchived: false,
      },
    });
  });

  it("tidak memuat jawaban, kontak, atau nama pemilik, juga bagi yang boleh melihat identitas", async () => {
    await addRequests([{}]);
    const identity = await customRole({
      ...GRANTS,
      "clients.identity.read": "all",
      "clients.financial.read": "all",
    });
    for (const role of [reader, identity]) {
      const response = await request(role, "POST", PATH, { q: tag });
      expect(response.headers.get("Cache-Control")).toContain("no-store");
      const text = await response.text();
      expect(text).toContain(tag);
      for (const hidden of [SECRET, "Pemilik Rahasia", "+62", "anggota-"])
        expect(text).not.toContain(hidden);
    }
  });

  it("query-nya tidak menyentuh tabel jawaban", () => {
    for (const q of ["", "usaha"]) {
      const input = { q, status: "submitted", program: "ibc" };
      const { rows, total } = requestListStatements(consultationRequestSearchSchema.parse(input));
      expect(rows.sql + total.sql).not.toMatch(/answers|owner_|phone/);
    }
  });

  it("tetap menampilkan pengajuan dari klien yang terarsip", async () => {
    await addRequests([{}], { archived_at: 5 });
    expect((await search()).data[0]?.client.isArchived).toBe(true);
  });
});

describe("saringan, urutan, dan halaman", () => {
  it("menyaring menurut status dan layanan", async () => {
    const { ids } = await addRequests([
      { program: "ibc", status: "submitted" },
      { program: "ibc", status: "closed" },
      { program: "pre_assessment", status: "submitted" },
    ]);
    expect(await idsOf({ status: "closed" })).toEqual([ids[1]]);
    expect(await idsOf({ program: "pre_assessment" })).toEqual([ids[2]]);
    expect(await idsOf({ program: "ibc", status: "submitted" })).toEqual([ids[0]]);
    expect(await idsOf({ status: "scheduled" })).toEqual([]);
  });

  it("mencari kode klien dan tidak menganggap tanda persen sebagai pola", async () => {
    await addRequests([{}]);
    const code = (await search()).data[0]?.client.code ?? "";
    expect((await search({ q: code.toLowerCase() })).data.map((row) => row.client.code)).toContain(
      code,
    );
    expect(await idsOf({ q: `${tag}%` })).toEqual([]);
    // Nama pemilik bukan kolom yang dicari.
    expect(await idsOf({ q: "Pemilik Rahasia" })).toEqual([]);
  });

  it("membagi halaman tanpa baris yang hilang atau berulang", async () => {
    const { ids } = await addRequests(Array.from({ length: 12 }, () => ({})));
    const sort = "createdAt:asc";
    const first = await search({ sort, pageSize: 10 });
    const second = await search({ sort, pageSize: 10, page: 2 });
    expect(first.meta.total).toBe(12);
    expect([...first.data, ...second.data].map(({ id }) => id)).toEqual(ids);
  });

  it.each([
    { status: "baru" },
    { program: "Bukan Kunci" },
    { sort: "ownerName:asc" },
    { pageSize: 500 },
    { memberId: "anggota-1" },
  ])("menolak %j", async (body) => {
    const response = await request(reader, "POST", PATH, body);
    expect(response.status).toBe(400);
    expect((await errorOf(response)).code).toBe("VALIDATION_FAILED");
  });

  it("daftar bawaan membaca index kunci utama, tanpa mengurutkan seluruh tabel", async () => {
    const { rows } = requestListStatements(consultationRequestSearchSchema.parse({}));
    const { results } = await env.DB.prepare(`EXPLAIN QUERY PLAN ${rows.sql}`)
      .bind(...rows.args)
      .all<{ detail: string }>();
    expect(results.map(({ detail }) => detail).join("\n")).toMatch(
      /SCAN r USING (COVERING )?INDEX sqlite_autoindex_consultation_requests_1/,
    );
  });

  it("halaman pertama hanya membaca baris halamannya, berapa pun jumlah pengajuannya", async () => {
    await addRequests(Array.from({ length: 150 }, () => ({})));
    const { rows } = requestListStatements(consultationRequestSearchSchema.parse({ pageSize: 10 }));
    const { meta, results } = await env.DB.prepare(rows.sql)
      .bind(...rows.args)
      .all();
    expect(results).toHaveLength(10);
    // Sekitar tujuh per baris. Menelusuri semua pengajuan berarti di atas 150.
    expect(meta.rows_read).toBeLessThan(100);
  });
});

describe("hak akses", () => {
  /** Ditolak, dan jawabannya tidak memuat apa pun tentang pengajuannya. */
  async function refused(role: Role) {
    await addRequests([{}]);
    const response = await request(role, "POST", PATH, { q: tag });
    expect(response.status).toBe(403);
    expect(await response.text()).not.toContain(tag);
  }

  const ALLOWED: readonly Role[] = ["super-admin", "operations"];

  it.each(ALLOWED)("%s membuka daftarnya", async (role) => {
    const { ids } = await addRequests([{}, {}]);
    expect((await search({}, role)).data.map(({ id }) => id)).toEqual([...ids].reverse());
  });

  // Manajemen menunggu konfirmasi; yang lain memang tidak diberi.
  it.each(ROLES.filter((role) => !ALLOWED.includes(role)))("%s ditolak", refused);

  it("izin khusus beserta izin melihat klien membuka daftarnya", async () => {
    const { ids } = await addRequests([{}]);
    expect((await search({}, reader)).data.map(({ id }) => id)).toEqual(ids);
  });

  it("Member ditolak saat memanggil alamatnya langsung, walau perannya keliru diberi izin", async () => {
    await addRequests([{}]);
    const granted = crypto.randomUUID();
    await sql(
      "INSERT INTO roles (id, key, name, realm, is_central, created_at) VALUES (?, ?, 'Uji', 'member', 0, 0)",
      granted,
      granted,
    ).run();
    for (const [permission, scope] of Object.entries(GRANTS))
      await sql(
        "INSERT INTO role_permissions (role_id, permission_key, scope) VALUES (?, ?, ?)",
        granted,
        permission,
        scope,
      ).run();
    for (const roles of [["role-member"], ["role-member", granted]]) {
      const id = crypto.randomUUID();
      await addUser({ id, realm: "member", roles });
      await sql(
        "INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
        await hashToken(`sesi-${id}`),
        id,
        Date.now(),
        Date.now(),
        Date.now() + 3_600_000,
      ).run();
      const response = await request(id as Role, "POST", PATH, { q: tag });
      expect(response.status).toBe(403);
      expect(await response.text()).not.toContain(tag);
    }
  });

  it("tanpa login ditolak", async () => {
    expect((await request(null, "POST", PATH, {})).status).toBe(401);
  });

  it.each([
    // Semua izin klien tetap tidak membuka daftar pengajuan.
    Object.fromEntries(
      permissionSchema.options
        .filter((name) => name.startsWith("clients."))
        .map((name) => [name, "all" as const]),
    ),
    { "consultation-requests.read": "all" },
    { "clients.read": "assigned", "consultation-requests.read": "all" },
    { "clients.read": "all", "consultation-requests.read": "assigned" },
    { "clients.read": "all", "consultation-requests.read": "own" },
  ] as const)("izin yang tidak lengkap ditolak: %j", async (grants) => {
    await refused(await customRole(grants));
  });
});
