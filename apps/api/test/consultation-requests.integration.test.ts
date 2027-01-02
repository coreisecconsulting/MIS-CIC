import { env } from "cloudflare:workers";
import { clientOptionLists, requestSectionSchema, requestStatusSchema } from "@cic/contracts";
import { getTableColumns, getTableName } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clients,
  consultationRequestAnswers,
  consultationRequests,
} from "../src/modules/clients/infrastructure/clients.schema";
import { programs } from "../src/modules/programs/infrastructure/programs.schema";
import { addClient, sql } from "./client-fixtures";
import { addUser } from "./fixtures";

/** Klien tidak bisa dihapus, jadi setiap test memakai member, klien, dan pengajuan baru. */
let sequence = 0;
let member: string;
let client: string;
const addMember = async () => {
  sequence += 1;
  const id = `m${sequence}`;
  await addUser({ id, realm: "member", roles: ["role-member"] });
  await sql(
    "INSERT INTO members (id, user_id, created_at, updated_at) VALUES (?, ?, 1, 1)",
    `profil-${id}`,
    id,
  ).run();
  return `profil-${id}`;
};
const idOf = (id: string) => `${id}-${member}`;
type Request = { id?: string; member: string; client: string; key?: string; status?: string };
const addRequest = ({
  id = "p1",
  member: owner,
  client,
  key = "k1",
  status = "submitted",
}: Request) =>
  sql(
    `INSERT INTO consultation_requests (id, member_id, client_id, program_id, form_version, status,
       idempotency_key, created_at, updated_at) VALUES (?, ?, ?, 'program-ibc', 'v1', ?, ?, 1, 1)`,
    idOf(id),
    owner,
    client,
    status,
    key,
  ).run();
const addAnswers = (section: string, json: string) =>
  sql("INSERT INTO consultation_request_answers VALUES (?, ?, ?)", idOf("p1"), section, json).run();

beforeEach(async () => {
  await addUser({ id: "pembuat" }).catch(() => {});
  member = await addMember();
  client = await addClient({ member_id: member });
});

describe("layanan", () => {
  it("bawaannya tepat tiga yang bisa diajukan (Q-37)", async () => {
    const { results } = await sql(
      "SELECT key, name FROM programs WHERE is_requestable = 1 AND is_active = 1 ORDER BY sort_order",
    ).all<{ key: string; name: string }>();
    expect(results.map(({ key }) => key)).toEqual([
      "initial_consultation",
      "ibc",
      "pre_assessment",
    ]);
    expect(results.map(({ name }) => name)).toEqual([
      "Konsultasi Awal",
      "Initial Business Check",
      "Pre-Assessment",
    ]);
  });
});

describe("satu member satu klien (Q-19)", () => {
  it("klien kedua ditolak, juga saat bersamaan; klien tanpa akun tidak dibatasi", async () => {
    await expect(addClient({ member_id: member })).rejects.toThrow(/UNIQUE/);
    const other = await addMember();
    const both = await Promise.allSettled([
      addClient({ member_id: other }),
      addClient({ member_id: other }),
    ]);
    expect(both.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    await addClient();
    await addClient();
  });

  it("klien yang sudah punya pengajuan tidak bisa pindah akun", async () => {
    const other = await addMember();
    const link = (to: string | null) =>
      sql("UPDATE clients SET member_id = ? WHERE id = ?", to, client).run();
    await link(null);
    await link(member);
    await addRequest({ member, client });
    await expect(link(other)).rejects.toThrow(/client_member_is_fixed/);
    await expect(link(null)).rejects.toThrow(/client_member_is_fixed/);
  });
});

describe("pengajuan", () => {
  it("hanya untuk klien milik member itu", async () => {
    const other = await addMember();
    await expect(addRequest({ member: other, client })).rejects.toThrow(/request_owner_mismatch/);
    const manual = await addClient();
    await expect(addRequest({ member, client: manual })).rejects.toThrow(/request_owner_mismatch/);
  });

  it("kiriman ulang ditolak per member, dan kunci yang sama milik member lain tidak bentrok", async () => {
    await addRequest({ member, client });
    await expect(addRequest({ id: "p2", member, client })).rejects.toThrow(/UNIQUE/);
    await addRequest({ id: "p3", member, client, key: "k2" });
    const other = await addMember();
    await addRequest({ id: "p4", member: other, client: await addClient({ member_id: other }) });
  });

  it("status sama dengan kontrak, dan asalnya tidak bisa diubah", async () => {
    for (const [index, status] of requestStatusSchema.options.entries())
      await addRequest({ id: `s${index}`, key: `s${index}`, member, client, status });
    await expect(addRequest({ member, client, status: "draft" })).rejects.toThrow(/CHECK/);
    for (const change of ["member_id = 'x'", "client_id = 'x'", "form_version = 'v2'"])
      await expect(
        sql(`UPDATE consultation_requests SET ${change} WHERE id = ?`, idOf("s0")).run(),
      ).rejects.toThrow(/request_origin_is_fixed/);
    await sql("UPDATE consultation_requests SET status = 'closed' WHERE id = ?", idOf("s0")).run();
  });

  it("jawaban disimpan per bagian menurut kontrak, dan hanya berupa objek", async () => {
    await addRequest({ member, client });
    for (const section of requestSectionSchema.options) await addAnswers(section, '{"a":"b"}');
    await expect(addAnswers("finance", "{}")).rejects.toThrow(/UNIQUE/);
    await sql("DELETE FROM consultation_request_answers WHERE request_id = ?", idOf("p1")).run();
    await expect(addAnswers("lain", "{}")).rejects.toThrow(/CHECK/);
    for (const json of ["[]", "bukan json", '"teks"', `{"a":"${"x".repeat(40000)}"}`])
      await expect(addAnswers("finance", json)).rejects.toThrow(/CHECK/);
  });

  it("daftar member dan daftar status dibaca lewat index tanpa pengurutan", async () => {
    for (const where of ["member_id = 'x'", "status = 'submitted'"]) {
      const { results } = await sql(
        `EXPLAIN QUERY PLAN SELECT id FROM consultation_requests WHERE ${where}
         ORDER BY created_at DESC, id DESC LIMIT 25`,
      ).all<{ detail: string }>();
      const plan = results.map(({ detail }) => detail).join("; ");
      expect(plan).toMatch(/USING (COVERING )?INDEX ix_requests_/);
      expect(plan).not.toMatch(/TEMP B-TREE/);
    }
  });
});

it("pilihan di formulir sama dengan daftar data klien", async () => {
  for (const [set, options] of Object.entries(clientOptionLists)) {
    const { results } = await sql(
      "SELECT code AS value, label FROM master_options WHERE set_key = ? ORDER BY sort_order",
      set,
    ).all();
    expect(results, set).toEqual(options);
  }
});

it("ID kosong ditolak database, di layanan maupun pengajuan", async () => {
  await expect(
    sql("INSERT INTO programs (id, key, name, sort_order) VALUES (NULL, 'x', 'Contoh', 9)").run(),
  ).rejects.toThrow(/NOT NULL constraint failed: programs.id/);
  await expect(
    sql(
      `INSERT INTO consultation_requests (id, member_id, client_id, program_id, form_version,
         idempotency_key, created_at, updated_at) VALUES (NULL, ?, ?, 'program-ibc', 'v1', 'k', 1, 1)`,
      member,
      client,
    ).run(),
  ).rejects.toThrow(/NOT NULL constraint failed: consultation_requests.id/);
});

it("izin pengajuan: Member atas miliknya, dan daftarnya hanya Super Admin dan Operasional", async () => {
  const { results } = await sql(
    "SELECT role_id, permission_key, scope FROM role_permissions WHERE permission_key LIKE '%requests%' ORDER BY permission_key, role_id",
  ).all();
  expect(results).toEqual([
    { role_id: "role-operations", permission_key: "consultation-requests.read", scope: "all" },
    { role_id: "role-super-admin", permission_key: "consultation-requests.read", scope: "all" },
    { role_id: "role-member", permission_key: "portal.requests", scope: "own" },
  ]);
});

it("skema di kode sama dengan tabelnya", async () => {
  for (const table of [clients, consultationRequests, consultationRequestAnswers, programs]) {
    const { results } = await env.DB.prepare("SELECT name FROM pragma_table_info(?)")
      .bind(getTableName(table))
      .all<{ name: string }>();
    const columns = Object.values(getTableColumns(table)).map(({ name }) => name);
    expect(columns.sort()).toEqual(results.map(({ name }) => name).sort());
  }
});
