import { env } from "cloudflare:workers";
import {
  type CrmBoard,
  type CrmColumn,
  crmBoardResponseSchema,
  crmColumnResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  basic,
  created,
  customRole,
  move,
  prepareClients,
  type Role,
  request,
  rowOf,
  setArchived,
} from "./client-api";

beforeEach(async () => {
  await prepareClients();
  // Klien tidak bisa dihapus, jadi milik test sebelumnya dikeluarkan dari papan.
  await env.DB.prepare("UPDATE clients SET archived_at = 1 WHERE archived_at IS NULL").run();
});

const board = async (query = "", role: Role = "qa"): Promise<CrmBoard> => {
  const response = await request(role, "GET", `/crm/board${query}`);
  expect(response.status, await response.clone().text()).toBe(200);
  return crmBoardResponseSchema.parse(await response.json()).data;
};
const columnIn = ({ columns }: CrmBoard, key: string): CrmColumn => {
  const found = columns.find((item) => item.key === key);
  if (!found) throw new Error(`Tidak ada kolom ${key}`);
  return found;
};
const column = async (key: string, query: string, role: Role = "qa"): Promise<CrmColumn> => {
  const response = await request(role, "GET", `/crm/board/columns/${key}${query}`);
  expect(response.status, await response.clone().text()).toBe(200);
  return crmColumnResponseSchema.parse(await response.json()).data;
};
const ids = (cards: { id: string }[]) => cards.map(({ id }) => id);

let round = 0;
/** Klien di kolom Klien Baru, terbaru lebih dulu. Yang berurutan ganjil sudah di Kualifikasi. */
async function fill(count: number): Promise<string[]> {
  round += 1;
  const template = await created("operations", basic());
  await setArchived("operations", template.id, "archive");
  const made = Array.from({ length: count }, (_, index) => `isi-${round}-${index}`);
  await env.DB.batch(
    made.flatMap((id, index) => [
      env.DB.prepare(
        `INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164, created_by, created_at, updated_at)
         SELECT ?, ?, 'Isi', 'Pemilik Uji', '+6200099999999', created_by, ?, 1 FROM clients WHERE id = ?`,
      ).bind(
        id,
        `CIC-C-${round}${String(index).padStart(4, "0")}`,
        10_000_000 - index,
        template.id,
      ),
      env.DB.prepare(
        "INSERT INTO client_stage_history (id, client_id, to_stage_id, changed_at) VALUES (?, ?, 'stage-lead-in', 1)",
      ).bind(`awal-${id}`, id),
      ...(index % 2
        ? [
            env.DB.prepare(
              `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, changed_at)
               VALUES (?, ?, 'stage-lead-in', 'stage-qualification', 1)`,
            ).bind(`lanjut-${id}`, id),
          ]
        : []),
    ]),
  );
  return made;
}

describe("jumlah kartu per kolom", () => {
  it("bawaannya 5, bisa 10 atau 20, dengan total sebenarnya dan urutan lintas tahap", async () => {
    const made = await fill(23);
    for (const [query, size] of [
      ["", 5],
      ["?size=10", 10],
      ["?size=20", 20],
    ] as const) {
      const shown = columnIn(await board(query), "new");
      expect(ids(shown.cards)).toEqual(made.slice(0, size));
      expect(shown).toMatchObject({ total: 23, limit: size, kept: [] });
      expect(shown.stages.map(({ key, total }) => [key, total])).toEqual([
        ["lead_in", 12],
        ["qualification", 11],
      ]);
    }
  });

  it("setiap kolom punya batasnya sendiri", async () => {
    const made = await fill(16);
    for (const id of made.slice(0, 8)) {
      const { crm_stage_id: from } = await rowOf(id);
      await move(id, String(from), "stage-follow-up");
    }
    const shown = await board("?more=follow_up:7");
    expect(columnIn(shown, "follow_up")).toMatchObject({ total: 8, limit: 7 });
    expect(ids(columnIn(shown, "follow_up").cards)).toEqual(made.slice(0, 7));
    expect(ids(columnIn(shown, "new").cards)).toEqual(made.slice(8, 13));
  });

  it.each([
    ["?size=20&more=new:5", 20],
    ["?size=10&more=new:9", 10],
    ["?size=10&more=new:10", 10],
    ["?size=5&more=new:1", 5],
    ["?size=5&more=new:6", 6],
    ["?size=20&more=new:21", 21],
  ])("%s: yang lebih besar berlaku, juga untuk kartu yang dibaca", async (query, limit) => {
    const made = await fill(23);
    const shown = columnIn(await board(query), "new");
    expect(shown).toMatchObject({ limit, total: 23 });
    expect(ids(shown.cards)).toEqual(made.slice(0, limit));
  });

  it("satu kolom dibaca dari atas, sama persis dengan isinya di papan", async () => {
    const made = await fill(60);
    expect(await column("new", "?limit=15")).toEqual(columnIn(await board("?more=new:15"), "new"));
    const last = await column("new", "?limit=50");
    expect(ids(last.cards)).toEqual(made.slice(0, 50));
    expect(last.total).toBe(60);
  });

  it("mengikuti letak tahap yang diatur Super Admin", async () => {
    const made = await fill(8);
    const place = (key: string) =>
      env.DB.prepare("UPDATE crm_stages SET board_column_key = ? WHERE key = 'qualification'")
        .bind(key)
        .run();
    await place("closing");
    const odd = made.filter((_, index) => index % 2);
    expect(ids((await column("closing", "?limit=3")).cards)).toEqual(odd.slice(0, 3));
    expect((await column("new", "?limit=10")).total).toBe(4);
    await place("new");
  });

  it.each([
    "/crm/board?size=7",
    "/crm/board?size=50",
    "/crm/board?more=new:51",
    "/crm/board?more=new:0",
    "/crm/board?more=new",
    "/crm/board?keep=a%20b",
    `/crm/board?keep=${Array.from({ length: 21 }, (_, index) => `k${index}`).join()}`,
    "/crm/board?asing=1",
    "/crm/board/columns/new",
    "/crm/board/columns/new?limit=51",
  ])("%s ditolak", async (path) => {
    expect((await request("qa", "GET", path)).status).toBe(400);
  });

  it("kolom yang tidak ada: 404", async () => {
    expect((await request("qa", "GET", "/crm/board/columns/asing?limit=5")).status).toBe(404);
  });
});

describe("kartu yang dipertahankan", () => {
  it("di luar batas: tampil sekali, tanpa mengubah total", async () => {
    const made = await fill(12);
    const old = made[11] as string;
    const inside = made[0] as string;
    const query = `keep=${old},${inside},${old}`;
    for (const shown of [
      columnIn(await board(`?${query}`), "new"),
      await column("new", `?limit=5&${query}`),
    ]) {
      expect(ids(shown.kept)).toEqual([old]);
      expect(ids(shown.cards)).toEqual(made.slice(0, 5));
      expect(shown.total).toBe(12);
    }
    // Sesudah batasnya cukup, kartu itu menjadi kartu biasa.
    const all = await column("new", `?limit=20&${query}`);
    expect(all.kept).toEqual([]);
    expect(ids(all.cards)).toEqual(made);
  });

  it("mengikuti kliennya ke kolom yang baru, dengan versi terbaru", async () => {
    const made = await fill(14);
    const old = made[12] as string;
    for (const id of made.slice(0, 6)) {
      const { crm_stage_id: from } = await rowOf(id);
      await move(id, String(from), "stage-follow-up");
    }
    await move(old, "stage-lead-in", "stage-follow-up");
    const shown = await board(`?keep=${old}`, "operations");
    expect(ids(columnIn(shown, "follow_up").kept)).toEqual([old]);
    expect(columnIn(shown, "new").kept).toEqual([]);
    expect(columnIn(shown, "follow_up").kept[0]).toMatchObject({
      version: (await rowOf(old)).version,
      stage: { key: "follow_up" },
      next: { key: "initial_consultation" },
    });
    // Kolom lain yang dibaca sendiri tidak ikut memuatnya.
    expect((await column("new", `?limit=5&keep=${old}`)).kept).toEqual([]);
  });

  it("yang terarsip, sudah berakhir, atau tidak ada: diabaikan", async () => {
    const made = await fill(10);
    const [archived, lost] = [made[8] as string, made[6] as string];
    await env.DB.prepare("UPDATE clients SET archived_at = 1 WHERE id = ?").bind(archived).run();
    await move(lost, "stage-lead-in", "stage-lost", "Alasan rahasia");
    const response = await request("qa", "GET", `/crm/board?keep=${archived},${lost},tidak-ada`);
    const text = await response.text();
    const shown = crmBoardResponseSchema.parse(JSON.parse(text)).data;
    expect(shown.columns.flatMap(({ kept }) => kept)).toEqual([]);
    expect(columnIn(shown, "new").total).toBe(8);
    for (const hidden of [archived, lost, "tidak-ada", "rahasia"])
      expect(text).not.toContain(hidden);
  });
});

describe("hak akses", () => {
  const PATHS = ["/crm/board", "/crm/board?keep=x", "/crm/board/columns/new?limit=5"];

  it("cakupan assigned tidak membuka CRM pusat maupun daftar klien", async () => {
    const [id] = await fill(1);
    const role = await customRole({ "clients.read": "assigned", "clients.crm.manage": "assigned" });
    for (const path of [...PATHS, `/crm/board?keep=${id}`]) {
      const response = await request(role, "GET", path);
      expect(response.status, path).toBe(403);
      expect(await response.text()).not.toContain("Isi");
    }
    expect((await request(role, "POST", "/clients/search", {})).status).toBe(403);
    const { version } = await rowOf(id as string);
    const moved = await request(role, "POST", `/clients/${id}/stage`, {
      version,
      to: "qualification",
    });
    expect(moved.status).toBe(403);
    expect((await rowOf(id as string)).version).toBe(version);
  });

  it("konsultan 403, tanpa login 401, juga untuk satu kolom", async () => {
    for (const path of PATHS) {
      expect((await request("consultant", "GET", path)).status, path).toBe(403);
      expect((await request(null, "GET", path)).status, path).toBe(401);
    }
  });

  it("QA melihat saja: tanpa tombol Maju, juga di kartu yang dipertahankan", async () => {
    const made = await fill(8);
    const shown = await column("new", `?limit=5&keep=${made[7]}`);
    expect(shown.kept).toHaveLength(1);
    expect([...shown.cards, ...shown.kept].every(({ next }) => next === null)).toBe(true);
  });
});

describe("pemakaian D1", () => {
  it("satu kolom: satu batch, dan jauh lebih sedikit baris daripada seluruh papan", async () => {
    await fill(200);
    await env.DB.prepare(
      `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, changed_at)
       SELECT 'maju-' || id, id, crm_stage_id, 'stage-follow-up', 1 FROM clients
       WHERE archived_at IS NULL AND created_at < ?`,
    )
      .bind(10_000_000 - 9)
      .run();
    const measure = async (path: string) => {
      const batches: number[] = [];
      const counted = new Proxy(env.DB, {
        get(target, name) {
          const value = Reflect.get(target, name);
          if (name !== "batch") return typeof value === "function" ? value.bind(target) : value;
          return async (statements: D1PreparedStatement[]) => {
            const results = await target.batch(statements);
            batches.push(results.reduce((sum, { meta }) => sum + meta.rows_read, 0));
            return results;
          };
        },
      });
      const response = await createApp().request(
        `/api/v1${path}`,
        { headers: { Cookie: "__Host-cic_session=sesi-qa" } },
        { ...env, DB: counted },
      );
      expect(response.status).toBe(200);
      expect(batches).toHaveLength(1);
      return batches[0] as number;
    };
    const whole = await measure("/crm/board");
    // Kolom Klien Baru hanya berisi 10 klien, jadi 190 klien di kolom lain tidak ikut dibaca.
    expect(await measure("/crm/board/columns/new?limit=10")).toBeLessThan(whole / 2);
  });
});
