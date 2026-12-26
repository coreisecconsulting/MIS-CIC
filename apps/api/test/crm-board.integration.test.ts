import { env } from "cloudflare:workers";
import { type CrmBoard, type CrmCard, crmBoardResponseSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { STAGES, type StageKey, stageId } from "../src/modules/clients/domain/stages";
import { startOfWeek } from "../src/modules/clients/domain/week";
import {
  cardsSql,
  NEW_SINCE,
  REACHED,
  TOTALS,
} from "../src/modules/clients/infrastructure/d1-crm-board";
import {
  basic,
  created,
  customRole,
  FULL,
  move,
  prepareClients,
  type Role,
  request,
  rowOf,
  setArchived,
} from "./client-api";

beforeEach(prepareClients);

const KEYS = STAGES.map(({ key }) => key);
const board = async (role: Role, query = ""): Promise<CrmBoard> => {
  const response = await request(role, "GET", `/crm/board${query}`);
  expect(response.status, await response.clone().text()).toBe(200);
  return crmBoardResponseSchema.parse(await response.json()).data;
};
const cardOf = ({ columns }: CrmBoard, id: string): (CrmCard & { column: string }) | undefined => {
  for (const { key, cards } of columns) {
    const card = cards.find((item) => item.id === id);
    if (card) return { ...card, column: key };
  }
  return undefined;
};
const totals = ({ columns }: CrmBoard) =>
  Object.fromEntries(columns.map(({ key, total }) => [key, total]));
async function clientAt(key: StageKey): Promise<string> {
  const { id } = await created("operations", basic());
  const path: StageKey[] =
    key === "lost"
      ? ["lead_in", "lost"]
      : key === "completed"
        ? [...KEYS.slice(0, 8), key]
        : KEYS.slice(0, KEYS.indexOf(key) + 1);
  for (const [index, to] of path.entries())
    if (index > 0)
      await move(
        id,
        stageId(path[index - 1] as StageKey),
        stageId(to),
        to === "lost" ? "Alasan rahasia" : null,
      );
  return id;
}

describe("isi papan", () => {
  it("setiap tahap aktif tampil di kolomnya; tahap akhir dan arsip tidak", async () => {
    const before = totals(await board("qa"));
    const ids = new Map<StageKey, string>();
    for (const key of KEYS) ids.set(key, await clientAt(key));
    const archived = await clientAt("follow_up");
    await setArchived("operations", archived, "archive");
    const after = await board("qa");
    const columnOf = (key: StageKey) => cardOf(after, ids.get(key) ?? "")?.column;
    expect(KEYS.map(columnOf)).toEqual([
      "new",
      "new",
      "follow_up",
      "consultation",
      "consultation",
      "presentation",
      "closing",
      "engagement",
      "extended_engagement",
      undefined,
      undefined,
    ]);
    expect(cardOf(after, archived)).toBeUndefined();
    const added = Object.entries(totals(after)).map(([key, total]) => [
      key,
      total - (before[key] ?? 0),
    ]);
    expect(Object.fromEntries(added)).toEqual({
      new: 2,
      follow_up: 1,
      consultation: 2,
      presentation: 1,
      closing: 1,
      engagement: 1,
      extended_engagement: 1,
    });
  });

  it("kartu hanya memuat ringkasan, untuk peran mana pun", async () => {
    const { id } = await created("operations", basic(FULL));
    for (const role of ["super-admin", "management", "operations", "marketing", "qa"] as const) {
      const response = await request(role, "GET", "/crm/board");
      const text = await response.text();
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(text).not.toMatch(/Pemilik Rahasia|\+6200|Direktur|rahasia|revenue|qualified|reason/i);
      const card = cardOf(crmBoardResponseSchema.parse(JSON.parse(text)).data, id);
      expect(card).toMatchObject({
        businessName: "Usaha Contoh",
        pic: "Nama marketing",
        stage: { key: "lead_in", label: "Lead masuk" },
        version: 1,
      });
    }
  });

  it("kolom ramai dipotong di 50 kartu terbaru, dengan jumlah sebenarnya", async () => {
    const template = await created("operations", basic());
    const before = totals(await board("qa")).new ?? 0;
    const future = Date.now() + 1_000_000;
    // Kualifikasi dan Lead masuk berbagi satu kolom, jadi pemotongannya sesudah keduanya digabung.
    await env.DB.batch(
      Array.from({ length: 60 }, (_, index) =>
        env.DB.prepare(
          `INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164, created_by, created_at, updated_at)
           SELECT ?, ?, ?, 'Pemilik Uji', '+6200099999999', created_by, ?, ? FROM clients WHERE id = ?`,
        ).bind(
          `ramai-${String(index).padStart(2, "0")}`,
          `CIC-C-9${String(index).padStart(4, "0")}`,
          `Ramai ${index}`,
          future + index,
          future,
          template.id,
        ),
      ),
    );
    for (let index = 0; index < 60; index += 1) {
      const id = `ramai-${String(index).padStart(2, "0")}`;
      await env.DB.prepare(
        "INSERT INTO client_stage_history (id, client_id, to_stage_id, changed_at) VALUES (?, ?, 'stage-lead-in', 1)",
      )
        .bind(`awal-${id}`, id)
        .run();
      if (index % 2) await move(id, "stage-lead-in", "stage-qualification");
    }
    const column = (await board("operations", "?more=new:50")).columns.find(
      ({ key }) => key === "new",
    );
    expect(column?.total).toBe(before + 60);
    expect(column?.cards.map(({ businessName }) => businessName)).toEqual(
      Array.from({ length: 50 }, (_, index) => `Ramai ${59 - index}`),
    );
    expect(new Set(column?.cards.map(({ stage }) => stage.key))).toEqual(
      new Set(["lead_in", "qualification"]),
    );
    // Dikeluarkan lagi, supaya tidak memenuhi kolom di test lain.
    await env.DB.prepare("UPDATE clients SET archived_at = 1 WHERE id LIKE 'ramai-%'").run();
  });

  it("satu tahap yang ramai: yang diambil tetap yang terbaru, dan waktu yang sama diurutkan ID", async () => {
    const template = await created("operations", basic());
    const at = Date.now() + 5_000_000;
    const ids = Array.from({ length: 60 }, (_, index) => `penuh-${String(index).padStart(2, "0")}`);
    // Lima yang paling lama, lalu 55 dengan waktu yang sama persis.
    const timeOf = (index: number) => (index < 5 ? at - 100 : at);
    await env.DB.batch(
      ids.flatMap((id, index) => [
        env.DB.prepare(
          `INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164, created_by, created_at, updated_at)
           SELECT ?, ?, 'Penuh', 'Pemilik Uji', '+6200099999999', created_by, ?, ? FROM clients WHERE id = ?`,
        ).bind(id, `CIC-C-8${String(index).padStart(4, "0")}`, timeOf(index), at, template.id),
        env.DB.prepare(
          "INSERT INTO client_stage_history (id, client_id, to_stage_id, changed_at) VALUES (?, ?, 'stage-lead-in', 1)",
        ).bind(`awal-${id}`, id),
      ]),
    );
    const column = (await board("qa", "?more=new:50")).columns.find(({ key }) => key === "new");
    expect(column?.cards.map(({ id }) => id)).toEqual(ids.slice(5, 55));
    await env.DB.prepare("UPDATE clients SET archived_at = 1 WHERE id LIKE 'penuh-%'").run();
  });

  it("mengikuti nama, letak, dan urutan yang diatur Super Admin", async () => {
    const id = await clientAt("assessment");
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE crm_stages SET board_column_key = 'presentation', label = 'Uji Tahap' WHERE key = 'assessment'",
      ),
      env.DB.prepare(
        "UPDATE crm_board_columns SET sort_order = 0, label = 'Uji Kolom' WHERE key = 'presentation'",
      ),
    ]);
    const changed = await board("qa");
    expect(changed.columns[0]).toMatchObject({ key: "presentation", title: "Uji Kolom" });
    expect(cardOf(changed, id)).toMatchObject({
      column: "presentation",
      stage: { label: "Uji Tahap" },
    });
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE crm_stages SET board_column_key = 'consultation', label = 'IBC / Pre-Assessment' WHERE key = 'assessment'",
      ),
      env.DB.prepare(
        "UPDATE crm_board_columns SET sort_order = 4, label = 'Presentasi' WHERE key = 'presentation'",
      ),
    ]);
  });
});

describe("tombol Maju", () => {
  it("persis satu tahap berikutnya dari 1 sampai 7, menurut izin, dan benar-benar diterima", async () => {
    const expected: Record<string, (index: number) => boolean> = {
      "super-admin": (index) => index < 7,
      operations: (index) => index < 7,
      marketing: (index) => index < 6,
      management: () => false,
      qa: () => false,
    };
    for (const [index, key] of KEYS.slice(0, 9).entries()) {
      for (const [role, may] of Object.entries(expected) as [Role, (index: number) => boolean][]) {
        const id = await clientAt(key);
        const card = cardOf(await board(role), id);
        expect(card?.next?.key ?? null, `${role} dari ${key}`).toBe(
          may(index) ? KEYS[index + 1] : null,
        );
        if (!card?.next) continue;
        const response = await request(role, "POST", `/clients/${id}/stage`, {
          version: card.version,
          to: card.next.key,
        });
        expect(response.status, `${role} dari ${key}`).toBe(200);
        expect((await rowOf(id)).crm_stage_id).toBe(stageId(card.next.key));
        expect(cardOf(await board(role), id)?.version).toBe(card.version + 1);
      }
    }
  });
});

describe("angka utama", () => {
  it("konversi dibaca dari riwayat: mundur dan tidak lanjut tetap dihitung, arsip tidak", async () => {
    const { figures: before } = await board("qa");
    const reached = await clientAt("agreement");
    await move(reached, "stage-agreement", "stage-follow-up", "Mundur");
    const lost = await clientAt("engagement");
    await move(lost, "stage-engagement", "stage-lost", "Batal");
    // Dua kali Akad tetap satu klien.
    await move(lost, "stage-lost", "stage-lead-in", "Buka lagi");
    await move(lost, "stage-lead-in", "stage-agreement", "Akad lagi");
    await clientAt("assessment");
    const archived = await clientAt("completed");
    await setArchived("operations", archived, "archive");
    const { figures } = await board("qa");
    expect(figures.agreement.reached - before.agreement.reached).toBe(2);
    expect(figures.agreement.total - before.agreement.total).toBe(3);
    const real = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM clients WHERE archived_at IS NULL",
    ).first<{ n: number }>();
    expect(figures.agreement.total).toBe(real?.n);
  });

  it("klien baru dihitung sejak Senin WIB, tanpa yang terarsip", async () => {
    const { figures: before } = await board("qa");
    const { id } = await created("operations", basic());
    const { id: hidden } = await created("operations", basic());
    await setArchived("operations", hidden, "archive");
    expect((await board("qa")).figures.newThisWeek).toBe(before.newThisWeek + 1);
    expect((await rowOf(id)).archived_at).toBeNull();
  });

  it("klien baru tetap dihitung sesudah pindah tahap, dan sesudah dipulihkan", async () => {
    const { figures: before } = await board("qa");
    await clientAt("agreement");
    await clientAt("lost");
    const { id } = await created("operations", basic());
    const { created_at: createdAt } = await rowOf(id);
    await setArchived("operations", id, "archive");
    expect((await board("qa")).figures.newThisWeek).toBe(before.newThisWeek + 2);
    expect((await setArchived("operations", id, "restore", 2)).status).toBe(200);
    expect((await rowOf(id)).created_at).toBe(createdAt);
    expect((await board("qa")).figures.newThisWeek).toBe(before.newThisWeek + 3);
  });

  it("klien minggu lalu yang dipulihkan minggu ini tidak menjadi klien baru", async () => {
    const template = await created("operations", basic());
    const { figures: before } = await board("qa");
    const at = startOfWeek(Date.now()) - 1;
    await env.DB.prepare(
      `INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164, created_by, created_at, updated_at)
       SELECT 'pulih-lama', 'CIC-C-70003', 'Lama', 'Pemilik Uji', '+6200099999998', created_by, ?, ? FROM clients WHERE id = ?`,
    )
      .bind(at, at, template.id)
      .run();
    expect((await setArchived("operations", "pulih-lama", "archive")).status).toBe(200);
    expect((await setArchived("operations", "pulih-lama", "restore", 2)).status).toBe(200);
    expect((await board("qa")).figures.newThisWeek).toBe(before.newThisWeek);
  });
});

it("yang ditambahkan tepat Senin 00.00 WIB ikut dihitung, sesaat sebelumnya tidak", async () => {
  const { figures: before } = await board("qa");
  const template = await created("operations", basic());
  const monday = startOfWeek(Date.now());
  const add = (id: string, code: string, at: number) =>
    env.DB.prepare(
      `INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164, created_by, created_at, updated_at)
       SELECT ?, ?, 'Batas', 'Pemilik Uji', '+6200099999999', created_by, ?, ? FROM clients WHERE id = ?`,
    ).bind(id, code, at, at, template.id);
  await env.DB.batch([
    add("batas-tepat", "CIC-C-70001", monday),
    add("batas-sebelum", "CIC-C-70002", monday - 1),
  ]);
  // Satu dari contoh di atas, dan satu yang tepat di batasnya.
  expect((await board("qa")).figures.newThisWeek).toBe(before.newThisWeek + 2);
  await env.DB.prepare("UPDATE clients SET archived_at = 1 WHERE id LIKE 'batas-%'").run();
});

describe("siapa yang ditolak", () => {
  it("konsultan, tanpa login, dan izin yang tidak lengkap", async () => {
    expect((await request("consultant", "GET", "/crm/board")).status).toBe(403);
    expect((await request(null, "GET", "/crm/board")).status).toBe(401);
    for (const grants of [
      { "clients.read": "own" },
      { "clients.crm.manage": "all" },
      { "crm-stages.manage": "all" },
    ] as Record<string, "all" | "own">[]) {
      const role = await customRole(grants);
      expect((await request(role, "GET", "/crm/board")).status).toBe(403);
    }
  });

  it("izin memajukan bercakupan own tidak memberi tombol", async () => {
    const role = await customRole({ "clients.read": "all", "clients.crm.manage": "own" });
    const id = await clientAt("lead_in");
    expect(cardOf(await board(role), id)?.next).toBeNull();
  });
});

describe("pemakaian D1", () => {
  const plan = async (sql: string, ...args: unknown[]) =>
    (
      await env.DB.prepare(`EXPLAIN QUERY PLAN ${sql}`)
        .bind(...args)
        .all<{ detail: string }>()
    ).results
      .map(({ detail }) => detail)
      .join("\n");

  it("setiap bagian memakai index", async () => {
    expect(await plan(cardsSql(true), "stage-lead-in", '{"new":50}', 5)).toMatch(
      /SEARCH c USING INDEX ix_clients_stage \(crm_stage_id=\?\)/,
    );
    expect(await plan(TOTALS)).toMatch(/INDEX ix_clients_stage/);
    expect(await plan(REACHED)).toMatch(/ix_client_stage_reached \(to_stage_id=\?\)/);
    expect(await plan(NEW_SINCE, 1)).toMatch(/ix_clients_created \(created_at>\?\)/);
  });

  it("kartu dibaca sebatas batas kolomnya, bukan seluruh tahapnya", async () => {
    const { meta } = await env.DB.prepare(cardsSql(false))
      .bind("stage-lead-in", '{"new":1}', 5)
      .run();
    expect(meta.rows_read).toBeLessThan(8);
  });

  it("satu batch untuk seluruh papan", async () => {
    let batches = 0;
    let singles = 0;
    const counted = new Proxy(env.DB, {
      get(target, name) {
        const value = Reflect.get(target, name);
        if (name === "batch")
          return (statements: D1PreparedStatement[]) => {
            batches += 1;
            return target.batch(statements);
          };
        if (name === "prepare") singles += 1;
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const { createApp } = await import("../src/app");
    const response = await createApp().request(
      "/api/v1/crm/board",
      { headers: { Cookie: "__Host-cic_session=sesi-qa" } },
      { ...env, DB: counted },
    );
    expect(response.status).toBe(200);
    // Satu untuk papan; sesi dibaca terpisah.
    expect(batches).toBe(1);
    expect(singles).toBeLessThanOrEqual(4 + 9 + 2);
  });
});
