import { env } from "cloudflare:workers";
import { createClientSchema, optionSetSchema, type Permission } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { type Actor, mergePermissions } from "../src/kernel/actor";
import {
  assertWritable,
  FIELD_GROUPS,
  readableFields,
  readableGroups,
} from "../src/modules/clients/domain/fields";
import { assertManagesFollowUps, writesNotes } from "../src/modules/clients/domain/notes";
import { STAGES, type StageKey, stageId, stageNumber } from "../src/modules/clients/domain/stages";
import { addClient, clientAt, move, sql, stageOf } from "./client-fixtures";
import { addUser } from "./fixtures";

/**
 * Migration 0007 diuji langsung lewat SQL, seolah aturan di aplikasi tidak ada: yang diuji adalah
 * yang ditolak database sendiri. Izin dibaca dari tabel peran yang sebenarnya.
 */
const db = env.DB;

beforeEach(async () => {
  await addUser({ id: "pembuat" }).catch(() => {});
});

describe("tahap", () => {
  it("database dan domain memuat tahap yang sama, dengan kolom papan sesuai 2A", async () => {
    const { results } = await db
      .prepare(
        `SELECT s.id, s.key, s.client_status AS status, s.portal_step_key AS portalStep,
                c.label AS board
         FROM crm_stages s LEFT JOIN crm_board_columns c ON c.key = s.board_column_key
         ORDER BY s.sort_order`,
      )
      .all<Record<string, string | null>>();
    expect(results.map(({ board: _, ...stage }) => stage)).toEqual(
      STAGES.map((stage) => ({ id: stageId(stage.key), ...stage })),
    );
    expect(results.map(({ board }) => board)).toEqual([
      "Klien Baru",
      "Klien Baru",
      "Follow Up",
      "Konsultasi",
      "Konsultasi",
      "Presentasi",
      "Closing / Akad",
      "Pendampingan",
      "Pendampingan Lanjutan",
      null,
      null,
    ]);
  });

  it("nama dan letaknya bisa diatur; kunci, status, dan langkah portal tidak", async () => {
    await db.batch([
      sql(
        "UPDATE crm_stages SET label = 'Nama lain', board_column_key = 'closing' WHERE key = 'follow_up'",
      ),
      sql(
        "UPDATE crm_stages SET label = 'Follow up', board_column_key = 'follow_up' WHERE key = 'follow_up'",
      ),
    ]);
    for (const change of [
      "key = 'x'",
      "client_status = 'active'",
      "portal_step_key = 'x'",
      "id = 'x'",
    ])
      await expect(
        sql(`UPDATE crm_stages SET ${change} WHERE key = 'follow_up'`).run(),
      ).rejects.toThrow(/crm_stage_is_fixed/);
    await expect(sql("DELETE FROM crm_stages WHERE key = 'lost'").run()).rejects.toThrow(
      /crm_stage_is_fixed/,
    );
  });
});

describe("riwayat adalah sumber tahap", () => {
  it("menambah riwayat memindahkan kliennya, dan alasan tidak lanjut ikut tersimpan lalu terhapus", async () => {
    const client = await clientAt("qualification");
    expect(await stageOf(client)).toEqual({
      crm_stage_id: "stage-qualification",
      lost_reason: null,
    });
    await move(client, "qualification", "lost", "Pindah kota");
    expect(await stageOf(client)).toEqual({
      crm_stage_id: "stage-lost",
      lost_reason: "Pindah kota",
    });
    await move(client, "lost", "lead_in");
    expect(await stageOf(client)).toEqual({ crm_stage_id: "stage-lead-in", lost_reason: null });
  });

  it("tahap tidak bisa diubah tanpa riwayat", async () => {
    const client = await clientAt("qualification");
    await expect(
      sql("UPDATE clients SET crm_stage_id = 'stage-agreement' WHERE id = ?", client).run(),
    ).rejects.toThrow(/stage_change_needs_history/);
    expect(await stageOf(client)).toMatchObject({ crm_stage_id: "stage-qualification" });
  });

  it("riwayat tidak bisa diubah atau dihapus", async () => {
    const client = await clientAt("qualification");
    const rows = () =>
      sql("SELECT * FROM client_stage_history WHERE client_id = ? ORDER BY rowid", client).all();
    const before = (await rows()).results;
    for (const query of [
      "UPDATE client_stage_history SET reason = 'Lain' WHERE client_id = ?",
      "UPDATE client_stage_history SET changed_by = NULL WHERE client_id = ?",
      "DELETE FROM client_stage_history WHERE client_id = ?",
    ])
      await expect(sql(query, client).run()).rejects.toThrow(/stage_history_is_immutable/);
    await expect(sql("DELETE FROM clients WHERE id = ?", client).run()).rejects.toThrow(
      /client_is_kept/,
    );
    // `OR REPLACE` menghapus baris lama tanpa menjalankan trigger hapus, jadi ditolak saat masuk.
    const { id } = before[0] as { id: string };
    await expect(
      sql(
        "INSERT OR REPLACE INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason, changed_at) VALUES (?, ?, 'stage-qualification', 'stage-follow-up', 'Palsu', 9)",
        id,
        client,
      ).run(),
    ).rejects.toThrow(/stage_history_is_immutable/);
    expect((await rows()).results).toEqual(before);
  });

  it("dua perpindahan dari tahap yang sama: hanya satu yang berhasil", async () => {
    const client = await clientAt("qualification");
    const results = await Promise.allSettled([
      move(client, "qualification", "follow_up"),
      move(client, "qualification", "lost"),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    const last = await sql(
      "SELECT to_stage_id FROM client_stage_history WHERE client_id = ? ORDER BY rowid DESC LIMIT 1",
      client,
    ).first("to_stage_id");
    expect((await stageOf(client))?.crm_stage_id).toBe(last);
  });

  it.each([
    [
      "klien baru tidak bisa langsung di tahap lain",
      /client_must_start_at_lead/,
      () => addClient({ crm_stage_id: "stage-engagement" }),
    ],
    [
      "riwayat pertama harus Lead masuk",
      /stage_origin_mismatch/,
      async () => move(await addClient(), null, "agreement"),
    ],
    [
      "riwayat pertama tanpa tahap asal",
      /stage_origin_mismatch/,
      async () => move(await addClient(), "lead_in", "qualification"),
    ],
    [
      "tidak bisa mulai lagi dari awal",
      /stage_origin_mismatch/,
      async () => move(await clientAt("qualification"), null, "lead_in"),
    ],
    [
      "tidak lanjut butuh alasan",
      /CHECK/,
      async () => move(await clientAt(), "lead_in", "lost", null),
    ],
    [
      "alasan tidak boleh kosong",
      /CHECK/,
      async () => move(await clientAt(), "lead_in", "lost", "  "),
    ],
  ] as const)("%s", async (_, error, attempt) => {
    await expect(attempt()).rejects.toThrow(error);
  });

  it("klien terarsip tidak bisa dipindahkan, dan arsip tidak mengubah tahapnya", async () => {
    const client = await clientAt("qualification");
    await sql("UPDATE clients SET archived_at = 5 WHERE id = ?", client).run();
    await expect(move(client, "qualification", "follow_up")).rejects.toThrow(/client_is_archived/);
    expect(await stageOf(client)).toMatchObject({ crm_stage_id: "stage-qualification" });
    await sql("UPDATE clients SET archived_at = NULL WHERE id = ?", client).run();
    await move(client, "qualification", "follow_up");
  });
});

describe("Akad wajib, juga bila aturan di aplikasi dilewati", () => {
  const LATER = ["engagement", "extended_engagement", "completed"] as const;

  it.each(LATER)("tanpa Akad tidak bisa ke %s", async (to) => {
    const client = await clientAt("assessment", "result_presentation");
    await expect(move(client, "result_presentation", to)).rejects.toThrow(/agreement_required/);
  });

  it("sesudah Akad bisa, juga setelah mundur dan maju lagi", async () => {
    const client = await clientAt(
      "agreement",
      "engagement",
      "follow_up",
      "agreement",
      "engagement",
    );
    await move(client, "engagement", "completed");
    await move(client, "completed", "extended_engagement");
    expect(await stageOf(client)).toMatchObject({ crm_stage_id: "stage-extended-engagement" });
  });

  it("dibuka kembali dari Tidak lanjut: Akad lama tidak berlaku lagi", async () => {
    const client = await clientAt("agreement", "engagement", "lost", "lead_in");
    for (const to of LATER)
      await expect(move(client, "lead_in", to)).rejects.toThrow(/agreement_required/);
    await move(client, "lead_in", "agreement");
    await move(client, "agreement", "engagement");
  });
});

describe("isi klien", () => {
  it("tiga isian wajib cukup, dan nomor yang sama boleh dipakai beberapa usaha", async () => {
    await addClient();
    const other = await addClient();
    const row = await sql("SELECT * FROM clients WHERE id = ?", other).first();
    expect(row).toMatchObject({
      crm_stage_id: "stage-lead-in",
      qualification: "needs_data",
      version: 1,
    });
  });

  it.each([
    ["kode", { code: "CIC-K-0001" }],
    ["nama usaha", { business_name: " " }],
    ["nama pemilik", { owner_name: "A" }],
    ["WA kosong", { owner_phone_e164: null }],
    ["WA lokal", { owner_phone_e164: "081200000001" }],
    ["WA berhuruf", { owner_phone_e164: "+62812abc0001" }],
    ["jumlah karyawan", { employee_count: -1 }],
    ["jumlah cabang", { branch_count: 100001 }],
    ["kelayakan", { qualification: "mungkin" }],
    ["alasan tanpa tidak lanjut", { lost_reason: "Alasan" }],
    ["tanpa pembuat", { created_by: null }],
    ["pembuat tidak dikenal", { created_by: "tidak-ada" }],
    ["pilihan tidak dikenal", { revenue_range_option_id: "tidak-ada" }],
    ["kota tidak dikenal", { city_code: "0000" }],
  ])("menolak %s yang salah", async (_, columns) => {
    await expect(addClient(columns)).rejects.toThrow(/CHECK|NOT NULL|FOREIGN KEY/);
  });

  it("kode ganda ditolak", async () => {
    const client = await addClient();
    const code = await sql("SELECT code FROM clients WHERE id = ?", client).first("code");
    await expect(addClient({ code })).rejects.toThrow(/client_already_exists/);
  });

  it("kode, pembuat, dan waktu dibuat tidak bisa diubah", async () => {
    const client = await addClient();
    await addUser({ id: "lain" }).catch(() => {});
    for (const change of [
      "code = 'CIC-C-9999'",
      "created_by = 'lain'",
      "created_at = 9",
      "id = 'x'",
    ])
      await expect(sql(`UPDATE clients SET ${change} WHERE id = ?`, client).run()).rejects.toThrow(
        /client_origin_is_fixed/,
      );
    await sql(
      "UPDATE clients SET business_name = 'Nama Baru', version = 2 WHERE id = ?",
      client,
    ).run();
  });

  it("follow up yang sudah dilakukan harus menyebut kanalnya", async () => {
    const client = await addClient();
    const add = (id: string, channel: string | null, done: number | null) =>
      sql(
        `INSERT INTO client_followups (id, client_id, channel, pic_user_id, due_on, done_at, created_by, created_at)
         VALUES (?, ?, ?, 'pembuat', '2026-12-24', ?, 'pembuat', 1)`,
        id,
        client,
        channel,
        done,
      ).run();
    await add("f1", null, null);
    await add("f2", "whatsapp", 5);
    await expect(add("f3", null, 5)).rejects.toThrow(/CHECK/);
  });

  it("papan dan nomor ganda dibaca lewat index", async () => {
    const plan = async (query: string) =>
      JSON.stringify((await db.prepare(`EXPLAIN QUERY PLAN ${query}`).all()).results);
    expect(
      await plan(
        "SELECT id FROM clients WHERE crm_stage_id = 'stage-lead-in' AND archived_at IS NULL ORDER BY created_at LIMIT 50",
      ),
    ).toContain("ix_clients_stage");
    expect(await plan("SELECT id FROM clients WHERE owner_phone_e164 = '+62'")).toContain(
      "ix_clients_phone",
    );
    expect(
      await plan(
        "SELECT client_id FROM client_stage_history WHERE to_stage_id = 'stage-agreement'",
      ),
    ).toContain("ix_client_stage_reached");
  });
});

describe("isian dari luar", () => {
  const valid = {
    businessName: "Usaha",
    ownerName: "Pemilik",
    ownerPhoneE164: "+62 812-0000-0001",
  };
  it("tiga isian wajib cukup, dan nomornya dirapikan", () => {
    expect(createClientSchema.parse(valid)).toEqual({ ...valid, ownerPhoneE164: "+6281200000001" });
    for (const key of Object.keys(valid))
      expect(createClientSchema.safeParse({ ...valid, [key]: undefined }).success).toBe(false);
  });

  it.each([
    "createdBy",
    "created_by",
    "code",
    "stage",
    "crmStageId",
    "lostReason",
    "createdAt",
    "archivedAt",
    "id",
    "ownerEmail",
  ])("%s dari luar ditolak, bukan diabaikan", (key) => {
    expect(createClientSchema.safeParse({ ...valid, [key]: "x" }).success).toBe(false);
  });
});

describe("daftar pilihan", () => {
  it("sembilan kelompok baru terisi dengan kode tetap, semuanya dikenal aplikasi", async () => {
    const { results } = await db
      .prepare(
        "SELECT set_key, code FROM master_options WHERE id LIKE 'option-%' ORDER BY set_key, sort_order",
      )
      .all<{ set_key: string; code: string }>();
    const sets = Object.groupBy(results, ({ set_key }) => set_key);
    expect(Object.keys(sets)).toHaveLength(9);
    for (const set of Object.keys(sets)) expect(optionSetSchema.safeParse(set).success).toBe(true);
    expect(sets.revenue_range?.map(({ code }) => code)).toEqual([
      "lt-5m",
      "5m-10m",
      "10m-25m",
      "25m-50m",
      "50m-100m",
      "100m-250m",
      "250m-500m",
      "500m-1b",
      "gte-1b",
      "unknown",
      "undisclosed",
    ]);
  });
});

describe("izin per peran (2B)", () => {
  const ROLES = [
    "super-admin",
    "management",
    "operations",
    "qa",
    "marketing",
    "consultant",
  ] as const;
  type Role = (typeof ROLES)[number];
  async function actorOf(...roles: Role[]): Promise<Actor> {
    const { results } = await sql(
      `SELECT permission_key, scope FROM role_permissions
       WHERE role_id IN (SELECT 'role-' || value FROM json_each(?))`,
      JSON.stringify(roles),
    ).all<{ permission_key: Permission; scope: "all" | "own" }>();
    const grants = results.map(({ permission_key, scope }) => [permission_key, scope] as const);
    return { userId: "u", name: "U", permissions: mergePermissions(grants) };
  }
  const EVERY = Object.keys(FIELD_GROUPS);
  /** Ditulis tangan dari tabel "Kelompok data klien". */
  const SEES: Record<Role, string[]> = {
    "super-admin": EVERY,
    operations: EVERY,
    management: EVERY,
    qa: ["summary", "business", "staffing", "operations", "system", "origin"],
    marketing: ["summary", "identity", "business", "staffing", "system", "notes", "origin"],
    consultant: [],
  };
  const FILLS: Record<Role, string[]> = {
    "super-admin": EVERY.filter((group) => group !== "notes" && group !== "origin"),
    operations: EVERY.filter((group) => group !== "notes" && group !== "origin"),
    management: [],
    qa: [],
    marketing: ["summary", "identity", "business", "system"],
    consultant: [],
  };
  const canFill = (actor: Actor, fields: readonly string[]) => {
    try {
      assertWritable(actor, fields);
      return true;
    } catch {
      return false;
    }
  };

  it.each(ROLES)("%s melihat dan mengisi kelompok yang disetujui saja", async (role) => {
    const actor = await actorOf(role);
    expect(readableGroups(actor)).toEqual(SEES[role]);
    const filled = Object.entries(FIELD_GROUPS).filter(([, { fields }]) => canFill(actor, fields));
    expect(filled.map(([name]) => name)).toEqual(FILLS[role]);
    // Satu kolom di luar haknya menolak semuanya.
    if (!FILLS[role].includes("financial"))
      expect(canFill(actor, ["businessName", "revenueRangeOptionId"])).toBe(false);
  });

  it("daftar lengkapnya sama persis dengan matriks 2B, tidak lebih dan tidak kurang", async () => {
    // S Super Admin, M Manajemen, O Operasional, Q QA, K Marketing.
    const MATRIX: Record<string, string> = {
      "clients.read": "SMOQK",
      "clients.manage": "SOK",
      "clients.identity.read": "SMOK",
      "clients.notes.read": "SMOK",
      "clients.notes.manage": "SOK",
      "clients.staffing.read": "SMOQK",
      "clients.staffing.manage": "SO",
      "clients.operations.read": "SMOQ",
      "clients.operations.manage": "SO",
      "clients.financial.read": "SMO",
      "clients.financial.manage": "SO",
      "clients.performance.read": "SMO",
      "clients.performance.manage": "SO",
      "clients.crm.manage": "SOK",
      "clients.engagement.manage": "SO",
      "clients.reopen": "SO",
      "clients.archive": "SO",
      "clients.export": "SMO",
      "crm-stages.manage": "S",
    };
    const letters = { S: "super-admin", M: "management", O: "operations", Q: "qa", K: "marketing" };
    const planned = Object.entries(MATRIX).flatMap(([permission, roles]) =>
      [...roles].map((role) => `role-${letters[role as keyof typeof letters]} ${permission} all`),
    );
    const { results } = await db
      .prepare(
        `SELECT role_id || ' ' || permission_key || ' ' || scope AS entry FROM role_permissions
         WHERE permission_key LIKE 'clients.%' OR permission_key LIKE 'crm-%'`,
      )
      .all<{ entry: string }>();
    expect(results.map(({ entry }) => entry).sort()).toEqual(planned.sort());
  });

  it("izin tindakan: tahap, buka kembali, arsip, dan ekspor", async () => {
    const holders = async (permission: Permission) => {
      const all = await Promise.all(
        ROLES.map(async (role) => [role, await actorOf(role)] as const),
      );
      return all.filter(([, actor]) => actor.permissions.has(permission)).map(([role]) => role);
    };
    expect(await holders("clients.crm.manage")).toEqual(["super-admin", "operations", "marketing"]);
    expect(await holders("clients.engagement.manage")).toEqual(["super-admin", "operations"]);
    expect(await holders("clients.reopen")).toEqual(["super-admin", "operations"]);
    expect(await holders("clients.archive")).toEqual(["super-admin", "operations"]);
    expect(await holders("clients.export")).toEqual(["super-admin", "management", "operations"]);
    expect(await holders("crm-stages.manage")).toEqual(["super-admin"]);
  });

  it("catatan klien punya izin sendiri, terpisah dari kontak pemilik (migration 0008)", async () => {
    const { results } = await db
      .prepare(
        `SELECT role_id || ' ' || permission_key || ' ' || scope AS grant_text FROM role_permissions
         WHERE permission_key LIKE 'clients.notes.%' ORDER BY 1`,
      )
      .all<{ grant_text: string }>();
    expect(results.map(({ grant_text }) => grant_text)).toEqual([
      "role-management clients.notes.read all",
      "role-marketing clients.notes.manage all",
      "role-marketing clients.notes.read all",
      "role-operations clients.notes.manage all",
      "role-operations clients.notes.read all",
      "role-super-admin clients.notes.manage all",
      "role-super-admin clients.notes.read all",
    ]);

    const without = async (role: Role, ...removed: Permission[]) => {
      const actor = await actorOf(role);
      return {
        ...actor,
        permissions: new Map([...actor.permissions].filter(([name]) => !removed.includes(name))),
      };
    };
    const noNotes = readableFields(await without("marketing", "clients.notes.read"));
    expect(noNotes).toContain("ownerPhoneE164");
    expect(noNotes).not.toContain("lostReason");
    const noContact = readableFields(await without("marketing", "clients.identity.read"));
    expect(noContact).toContain("lostReason");
    expect(noContact).not.toContain("ownerPhoneE164");
  });

  it("menulis catatan dan mengelola follow up: hanya Super Admin, Operasional, dan Marketing", async () => {
    const allowed = async (check: (actor: Actor) => boolean) => {
      const all = await Promise.all(
        ROLES.map(async (role) => [role, await actorOf(role)] as const),
      );
      return all.filter(([, actor]) => check(actor)).map(([role]) => role);
    };
    const writers = ["super-admin", "operations", "marketing"];
    expect(await allowed(writesNotes)).toEqual(writers);
    expect(
      await allowed((actor) => {
        try {
          assertManagesFollowUps(actor);
          return true;
        } catch {
          return false;
        }
      }),
    ).toEqual(writers);
    // Menulis tanpa boleh membaca tidak cukup.
    const blind = await actorOf("marketing");
    const unread = new Map(blind.permissions);
    unread.delete("clients.notes.read");
    expect(writesNotes({ ...blind, permissions: unread })).toBe(false);
    // Izin catatan saja tidak memberi hak mengelola follow up.
    const notesOnly = await actorOf("marketing");
    const permissions = new Map(notesOnly.permissions);
    permissions.delete("clients.crm.manage");
    expect(() => assertManagesFollowUps({ ...notesOnly, permissions })).toThrow(/follow up/);
  });

  it("QA tidak pernah menerima kontak pemilik, keuangan, kinerja, atau catatan bebas", async () => {
    const fields: string[] = readableFields(await actorOf("qa"));
    for (const hidden of [
      "ownerName",
      "ownerPhoneE164",
      "ownerPosition",
      "revenueRangeOptionId",
      "capitalSourceOptionId",
      "businessModel",
      "operatingPhaseOptionId",
      "lostReason",
    ])
      expect(fields).not.toContain(hidden);
  });

  it("peran gabungan mendapat gabungannya, dan Konsultan tidak menambah apa pun", async () => {
    expect(readableGroups(await actorOf("qa", "consultant"))).toEqual(SEES.qa);
    expect(readableGroups(await actorOf("qa", "marketing"))).toEqual(
      EVERY.filter((group) => group !== "financial" && group !== "performance"),
    );
  });

  it("setiap kolom isian termasuk tepat satu kelompok, dan tanpa clients.read semuanya tertutup", async () => {
    const all = Object.values(FIELD_GROUPS).flatMap(({ fields }) => [...fields] as string[]);
    expect(new Set(all).size).toBe(all.length);
    for (const field of Object.keys(createClientSchema.shape)) expect(all).toContain(field);
    const partial = { ...(await actorOf("super-admin")) };
    const permissions = new Map(partial.permissions);
    permissions.delete("clients.read");
    expect(readableGroups({ ...partial, permissions })).toEqual([]);
    expect(canFill({ ...partial, permissions }, ["revenueRangeOptionId"])).toBe(false);
  });
});

it("setiap tahap punya nomor urut yang sama di kode dan database", async () => {
  const { results } = await db
    .prepare("SELECT key, sort_order FROM crm_stages")
    .all<{ key: StageKey; sort_order: number }>();
  for (const { key, sort_order } of results) expect(stageNumber(key)).toBe(sort_order);
});
