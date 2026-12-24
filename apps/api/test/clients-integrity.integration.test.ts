import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { findMove } from "../src/modules/clients/domain/stage-moves";
import { STAGES, type StageKey, stageId } from "../src/modules/clients/domain/stages";
import { D1UnitOfWork } from "../src/platform/database/d1-unit-of-work";
import { addClient, clientAt, move, sql, stageOf } from "./client-fixtures";
import { addUser } from "./fixtures";

/**
 * Migration 0009: lima celah dari tinjauan P4-03 dan jalan lain yang sejenis. Semuanya ditulis
 * langsung lewat SQL, seolah aturan di aplikasi dilewati.
 */
const db = env.DB;
const all = async (query: string, ...values: unknown[]) =>
  (await sql(query, ...values).all<Record<string, unknown>>()).results;

/** Seluruh isi yang dijaga, beserta rowid-nya. */
const snapshot = async () => ({
  clients: await all("SELECT rowid AS r, * FROM clients ORDER BY rowid"),
  history: await all("SELECT rowid AS r, * FROM client_stage_history ORDER BY rowid"),
  stages: await all("SELECT rowid AS r, * FROM crm_stages ORDER BY rowid"),
});
/** Ditolak dengan alasan yang benar, dan tidak ada satu baris pun yang berubah. */
async function rejects(error: RegExp, ...statements: D1PreparedStatement[]) {
  const before = await snapshot();
  await expect(db.batch(statements)).rejects.toThrow(error);
  expect(await snapshot()).toEqual(before);
}
const insertClient = (verb: string, columns: Record<string, unknown>, tail = "") => {
  const row = {
    id: "baru",
    code: "CIC-C-8888",
    business_name: "Penimpa",
    owner_name: "Penimpa",
    owner_phone_e164: "+6281299999999",
    created_by: "lain",
    created_at: 9,
    updated_at: 9,
    ...columns,
  };
  const names = Object.keys(row);
  return sql(
    `${verb} INTO clients (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")}) ${tail}`,
    ...Object.values(row),
  );
};
const insertHistory = (verb: string, columns: Record<string, unknown>, tail = "") => {
  const row = {
    id: `palsu-${crypto.randomUUID()}`,
    from_stage_id: null as string | null,
    to_stage_id: "stage-lead-in",
    reason: "Palsu",
    changed_at: 9,
    ...columns,
  };
  const names = Object.keys(row);
  return sql(
    `${verb} INTO client_stage_history (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")}) ${tail}`,
    ...Object.values(row),
  );
};
const codeOf = (id: string) =>
  sql("SELECT code FROM clients WHERE id = ?", id).first<string>("code");
const rowidOf = (table: string, id: string) =>
  sql(`SELECT rowid AS r FROM ${table} WHERE id = ?`, id).first<number>("r");
const lastRow = async (client: string) =>
  (await sql(
    "SELECT rowid AS r, id, to_stage_id AS stage, reason FROM client_stage_history WHERE client_id = ? ORDER BY rowid DESC LIMIT 1",
    client,
  ).first<{ r: number; id: string; stage: string; reason: string | null }>()) ?? {
    r: 0,
    id: "",
    stage: "",
    reason: null,
  };
/** Janji utamanya, untuk semua klien yang pernah dibuat di berkas ini. */
const inconsistencies = () =>
  all(`SELECT c.id FROM clients c
       JOIN client_stage_history h ON h.rowid =
         (SELECT MAX(rowid) FROM client_stage_history WHERE client_id = c.id)
       WHERE c.crm_stage_id <> h.to_stage_id
          OR c.lost_reason IS NOT CASE WHEN h.to_stage_id = 'stage-lost' THEN h.reason END`);

beforeEach(async () => {
  await addUser({ id: "pembuat" }).catch(() => {});
  await addUser({ id: "lain" }).catch(() => {});
});

describe("C1: Akad diulang setelah Tidak lanjut", () => {
  const EARLY: StageKey[] = ["lead_in", "qualification", "follow_up"];
  const OTHERS = STAGES.map(({ key }) => key).filter((key) => ![...EARLY, "lost"].includes(key));

  it.each(OTHERS)("tidak bisa dibuka langsung ke %s, walau dulu pernah Akad", async (to) => {
    const client = await clientAt("agreement", "engagement", "lost");
    const before = await snapshot();
    await expect(move(client, "lost", to)).rejects.toThrow(/reopen_must_start_early/);
    expect(await snapshot()).toEqual(before);
  });

  it.each(EARLY)("bisa dibuka ke %s, lalu harus Akad lagi", async (to) => {
    const client = await clientAt("agreement", "engagement", "lost", to);
    for (const later of ["engagement", "extended_engagement", "completed"] as const)
      await expect(move(client, to, later)).rejects.toThrow(/agreement_required/);
    await move(client, to, "agreement");
    await move(client, "agreement", "engagement");
    await move(client, "engagement", "completed");
    expect(await stageOf(client)).toEqual({ crm_stage_id: "stage-completed", lost_reason: null });
  });

  it("berulang kali: setiap putaran butuh Akad sendiri", async () => {
    const client = await clientAt();
    let from: StageKey = "lead_in";
    for (const round of [1, 2, 3]) {
      await expect(move(client, from, "engagement")).rejects.toThrow(/agreement_required/);
      await move(client, from, "agreement");
      await move(client, "agreement", "engagement");
      await move(client, "engagement", "lost", `Alasan ${round}`);
      expect(await stageOf(client)).toEqual({
        crm_stage_id: "stage-lost",
        lost_reason: `Alasan ${round}`,
      });
      for (const later of ["engagement", "completed"] as const)
        await expect(move(client, "lost", later)).rejects.toThrow(/reopen_must_start_early/);
      from = EARLY[round - 1] ?? "lead_in";
      await move(client, "lost", from);
    }
    expect(await inconsistencies()).toEqual([]);
  });
});

describe("C2: klien tidak bisa ditimpa, digusur, atau dihapus", () => {
  it.each(["INSERT OR REPLACE", "REPLACE"])(
    "%s dengan ID, kode, atau rowid yang ada",
    async (verb) => {
      const client = await clientAt("agreement", "engagement");
      const code = await codeOf(client);
      const rowid = await rowidOf("clients", client);
      for (const taken of [{ id: client }, { code }, { rowid }, { id: client, code }])
        await rejects(/client_already_exists/, insertClient(verb, taken));
    },
  );

  it("juga klien yang belum punya riwayat dan yang terarsip", async () => {
    const bare = await addClient();
    const archived = await clientAt("qualification");
    await sql("UPDATE clients SET archived_at = 5 WHERE id = ?", archived).run();
    for (const id of [bare, archived]) {
      await rejects(/client_already_exists/, insertClient("INSERT OR REPLACE", { id }));
      await rejects(/client_already_exists/, insertClient("REPLACE", { code: await codeOf(id) }));
      await rejects(/client_is_kept/, sql("DELETE FROM clients WHERE id = ?", id));
    }
  });

  it("UPSERT dan OR IGNORE pada klien yang ada", async () => {
    const client = await clientAt("qualification");
    await rejects(
      /client_already_exists/,
      insertClient(
        "INSERT",
        { id: client },
        "ON CONFLICT (id) DO UPDATE SET created_by = excluded.created_by",
      ),
    );
    await rejects(
      /client_already_exists/,
      insertClient(
        "INSERT",
        { code: await codeOf(client) },
        "ON CONFLICT (code) DO UPDATE SET id = excluded.id",
      ),
    );
    await rejects(/client_already_exists/, insertClient("INSERT OR IGNORE", { id: client }));
  });

  it("menghapus lalu membuat ulang dalam satu batch, dengan pemeriksaan rujukan ditunda", async () => {
    const client = await clientAt("agreement", "engagement");
    await rejects(
      /client_is_kept/,
      sql("PRAGMA defer_foreign_keys = on"),
      sql("DELETE FROM clients WHERE id = ?", client),
      insertClient("INSERT", { id: client }),
    );
  });

  it.each(["UPDATE", "UPDATE OR REPLACE"])("%s pada identitas dan rowid", async (verb) => {
    const victim = await addClient();
    const client = await addClient();
    for (const change of [
      "id = 'x'",
      "code = (SELECT code FROM clients WHERE id = ?2)",
      "created_by = 'lain'",
      "created_at = 99",
    ]) {
      const query = `${verb} clients SET ${change} WHERE id = ?1`;
      const statement = query.includes("?2") ? sql(query, client, victim) : sql(query, client);
      await rejects(/client_origin_is_fixed/, statement);
    }
    await rejects(
      /rowid_is_managed/,
      sql(
        `${verb} clients SET rowid = (SELECT rowid FROM clients WHERE id = ?2) WHERE id = ?1`,
        client,
        victim,
      ),
    );
  });

  it("rowid tidak bisa dipilih di bawah 1, karena -1 dipakai SQLite sebagai penanda", async () => {
    for (const rowid of [-1, 0])
      await rejects(/rowid_is_managed/, insertClient("INSERT", { rowid }));
  });

  it("tahap tidak bisa dipisahkan dari riwayatnya", async () => {
    const client = await clientAt("qualification");
    for (const verb of ["UPDATE", "UPDATE OR REPLACE", "UPDATE OR IGNORE"])
      await rejects(
        /stage_change_needs_history/,
        sql(`${verb} clients SET crm_stage_id = 'stage-completed' WHERE id = ?`, client),
      );
    await rejects(
      /client_must_start_at_lead/,
      insertClient("INSERT", { crm_stage_id: "stage-lost", lost_reason: "x" }),
    );
  });
});

describe("C3: riwayat tahap hanya bertambah", () => {
  it.each(["INSERT OR REPLACE", "REPLACE"])(
    "%s menimpa baris sendiri maupun milik klien lain",
    async (verb) => {
      const victim = await clientAt("agreement");
      const target = await lastRow(victim);
      const attacker = await addClient();
      await rejects(
        /stage_history_is_immutable/,
        insertHistory(verb, {
          rowid: target.r,
          client_id: victim,
          from_stage_id: target.stage,
          to_stage_id: "stage-lead-in",
        }),
      );
      await rejects(
        /stage_history_is_immutable/,
        insertHistory(verb, { rowid: target.r, client_id: attacker }),
      );
      await rejects(
        /stage_history_is_immutable/,
        insertHistory(verb, { id: target.id, client_id: attacker }),
      );
    },
  );

  it("UPSERT, UPDATE, dan DELETE", async () => {
    const client = await clientAt("agreement");
    const { id } = await lastRow(client);
    await rejects(
      /stage_history_is_immutable/,
      insertHistory(
        "INSERT",
        { id, client_id: client },
        "ON CONFLICT (id) DO UPDATE SET reason = excluded.reason",
      ),
    );
    for (const query of [
      "UPDATE client_stage_history SET reason = 'x' WHERE id = ?",
      "UPDATE OR REPLACE client_stage_history SET rowid = rowid - 1 WHERE id = ?",
      "UPDATE OR IGNORE client_stage_history SET to_stage_id = 'stage-completed' WHERE id = ?",
      "DELETE FROM client_stage_history WHERE id = ?",
    ])
      await rejects(/stage_history_is_immutable/, sql(query, id));
  });

  it("urutannya tidak bisa dilompati dengan memilih rowid", async () => {
    await clientAt("qualification");
    const client = await addClient();
    const { r } = await lastRow(client);
    expect(r).toBe(0);
    for (const rowid of [-1, 0, 9_007_199_254_740_991])
      await rejects(/rowid_is_managed/, insertHistory("INSERT", { rowid, client_id: client }));
  });

  it("perpindahan yang gagal membatalkan seluruh batch, dan yang sah tetap bisa sesudahnya", async () => {
    const client = await clientAt("qualification");
    const valid = {
      client_id: client,
      from_stage_id: "stage-qualification",
      to_stage_id: "stage-follow-up",
    };
    await rejects(
      /agreement_required/,
      insertHistory("INSERT", valid),
      insertHistory("INSERT", {
        ...valid,
        from_stage_id: "stage-follow-up",
        to_stage_id: "stage-engagement",
      }),
    );
    await move(client, "qualification", "follow_up");
    expect(await stageOf(client)).toMatchObject({ crm_stage_id: "stage-follow-up" });
  });
});

describe("C4: daftar tahap tertutup", () => {
  const copy = (verb: string, status: string, order: string) =>
    sql(
      `${verb} INTO crm_stages (id, key, label, client_status, sort_order)
       SELECT id, key, label, '${status}', ${order} FROM crm_stages WHERE key = 'follow_up'`,
    );

  it("tidak bisa ditambah, ditimpa, atau di-UPSERT", async () => {
    await rejects(
      /crm_stage_is_fixed/,
      sql(
        "INSERT INTO crm_stages (id, key, label, client_status, sort_order) VALUES ('stage-x', 'x', 'Buatan', 'active', 12)",
      ),
    );
    for (const verb of ["INSERT OR REPLACE", "REPLACE", "INSERT OR IGNORE"])
      await rejects(/crm_stage_is_fixed/, copy(verb, "active", "sort_order"));
    await rejects(
      /crm_stage_is_fixed/,
      sql(`INSERT INTO crm_stages (id, key, label, client_status, sort_order)
           VALUES ('stage-lost', 'lost', 'Tidak lanjut', 'active', 11)
           ON CONFLICT (id) DO UPDATE SET client_status = excluded.client_status`),
    );
  });

  it("tidak bisa digusur lewat urutan atau rowid", async () => {
    for (const change of ["sort_order = 5", "sort_order = 99", "rowid = 5"])
      for (const verb of ["UPDATE", "UPDATE OR REPLACE"])
        await rejects(
          /crm_stage_is_fixed/,
          sql(`${verb} crm_stages SET ${change} WHERE key = 'qualification'`),
        );
  });

  it("nama dan letaknya di papan tetap bisa diatur", async () => {
    const read = () =>
      sql(
        "SELECT label, board_column_key, version FROM crm_stages WHERE key = 'follow_up'",
      ).first();
    const before = await read();
    await sql(
      "UPDATE crm_stages SET label = 'Nama Lain', board_column_key = 'closing', version = version + 1 WHERE key = 'follow_up'",
    ).run();
    expect(await read()).toMatchObject({ label: "Nama Lain", board_column_key: "closing" });
    await sql(
      "UPDATE crm_stages SET label = ?, board_column_key = ?, version = ? WHERE key = 'follow_up'",
      before?.label,
      before?.board_column_key,
      before?.version,
    ).run();
    await expect(
      sql("UPDATE crm_stages SET board_column_key = 'tidak-ada' WHERE key = 'follow_up'").run(),
    ).rejects.toThrow(/FOREIGN KEY/);
  });

  it("klien dan riwayat hanya bisa menyebut tahap yang ada", async () => {
    const client = await clientAt("qualification");
    await rejects(
      /FOREIGN KEY/,
      insertHistory("INSERT", {
        client_id: client,
        from_stage_id: "stage-qualification",
        to_stage_id: "stage-x",
      }),
    );
  });
});

describe("C5: alasan tidak lanjut mengikuti riwayat", () => {
  it("tidak bisa diganti atau dikosongkan langsung", async () => {
    const client = await clientAt("qualification");
    await move(client, "qualification", "lost", "Pindah kota");
    for (const value of ["Alasan lain", null, ""])
      for (const verb of ["UPDATE", "UPDATE OR REPLACE", "UPDATE OR IGNORE"])
        await rejects(
          /lost_reason_follows_history/,
          sql(`${verb} clients SET lost_reason = ? WHERE id = ?`, value, client),
        );
    // Bersama kolom lain pun tidak lolos.
    await rejects(
      /lost_reason_follows_history/,
      sql("UPDATE clients SET business_name = 'Baru', lost_reason = 'Lain' WHERE id = ?", client),
    );
  });

  it("tidak bisa diisi pada klien yang masih berjalan", async () => {
    const client = await clientAt("qualification");
    await rejects(
      /lost_reason_follows_history/,
      sql("UPDATE clients SET lost_reason = 'Alasan' WHERE id = ?", client),
    );
  });

  it("menyimpan ulang nilai yang sama tidak terhalang", async () => {
    const client = await clientAt("lost");
    await sql(
      "UPDATE clients SET lost_reason = lost_reason, business_name = 'Nama Baru' WHERE id = ?",
      client,
    ).run();
    expect(await stageOf(client)).toEqual({ crm_stage_id: "stage-lost", lost_reason: "Alasan" });
  });
});

describe("pekerjaan yang sah tidak terhalang", () => {
  const PATHS: Partial<Record<StageKey, StageKey[]>> = {
    lead_in: [],
    engagement: ["agreement", "engagement"],
    extended_engagement: ["agreement", "engagement", "extended_engagement"],
    completed: ["agreement", "engagement", "completed"],
  };
  const keys = STAGES.map(({ key }) => key);
  const legal = keys.flatMap((from) =>
    keys.filter((to) => findMove(from, to)).map((to) => [from, to] as const),
  );

  it("setiap perpindahan yang diizinkan domain juga diterima database", async () => {
    expect(legal.length).toBeGreaterThan(60);
    for (const [from, to] of legal) {
      const client = await clientAt(...(PATHS[from] ?? [from]));
      await move(client, from, to);
      expect((await stageOf(client))?.crm_stage_id, `${from} ke ${to}`).toBe(stageId(to));
    }
    expect(await inconsistencies()).toEqual([]);
  });

  it("satu siklus lengkap dengan penjaga versi, arsip, dan pulihkan", async () => {
    const id = "klien-siklus";
    const start = new D1UnitOfWork(db);
    start.add(insertClient("INSERT", { id, code: "CIC-C-7777", created_by: "pembuat" }));
    start.add(insertHistory("INSERT", { id: "siklus-0", client_id: id, reason: null }));
    await start.commit();

    let version = 1;
    let stage: StageKey = "lead_in";
    const bump = (expected: number, set = "updated_at = 10") =>
      sql(
        `UPDATE clients SET version = version + 1, ${set} WHERE id = ? AND version = ?`,
        id,
        expected,
      );
    const go = async (to: StageKey, expected = version) => {
      const work = new D1UnitOfWork(db);
      work.addVersioned(bump(expected));
      work.add(
        insertHistory("INSERT", {
          client_id: id,
          from_stage_id: stageId(stage),
          to_stage_id: stageId(to),
        }),
      );
      await work.commit();
      version += 1;
      stage = to;
    };
    await go("agreement");
    await go("engagement");
    await expect(go("completed", version - 1)).rejects.toThrow();
    expect(await stageOf(id)).toMatchObject({ crm_stage_id: "stage-engagement" });
    await go("completed");
    await go("extended_engagement");
    await go("lost");
    await go("follow_up");

    const edit = (set: string) => new D1UnitOfWork(db).addVersioned(bump(version, set)).commit();
    await edit("archived_at = 5");
    version += 1;
    expect(await stageOf(id)).toMatchObject({ crm_stage_id: "stage-follow-up" });
    await expect(go("agreement")).rejects.toThrow(/client_is_archived/);
    await edit("archived_at = NULL, business_name = 'Nama Baru', pic_user_id = 'lain'");
    version += 1;
    await go("agreement");
    expect(
      await sql(
        "SELECT code, created_by, created_at, business_name, version FROM clients WHERE id = ?",
        id,
      ).first(),
    ).toEqual({
      code: "CIC-C-7777",
      created_by: "pembuat",
      created_at: 9,
      business_name: "Nama Baru",
      version,
    });
    expect(await inconsistencies()).toEqual([]);
  });

  it("dua perpindahan bersamaan: hanya satu yang tercatat", async () => {
    const client = await clientAt("agreement");
    const results = await Promise.allSettled([
      move(client, "agreement", "engagement"),
      move(client, "agreement", "lost"),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await inconsistencies()).toEqual([]);
  });
});
