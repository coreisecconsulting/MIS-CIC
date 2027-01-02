import { env } from "cloudflare:workers";
import {
  type Program,
  programPageSchema,
  programResponseSchema,
  publicServicesResponseSchema,
  requestProgramsResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { D1ProgramRepository } from "../src/modules/programs/infrastructure/d1-program-repository";
import { customRole, errorOf, prepareClients, type Role, request } from "./client-api";
import { sql } from "./client-fixtures";

const ADMIN: Role = "super-admin";
const input = (name: string, changes = {}) => ({
  name,
  summary: "",
  icon: "store",
  isPublic: false,
  isRequestable: false,
  ...changes,
});
const list = async () =>
  programPageSchema.parse(await (await request(ADMIN, "GET", "/programs")).json()).data;
const save = async (response: Response | Promise<Response>, status = 200): Promise<Program> => {
  const found = await response;
  expect(found.status, await found.clone().text()).toBe(status);
  return programResponseSchema.parse(await found.json()).data;
};
/** Layanan tidak bisa dihapus, jadi setiap test memakai nama sendiri. */
const unique = () => `Uji ${crypto.randomUUID().slice(0, 8)}`;
const add = (changes = {}) =>
  save(request(ADMIN, "POST", "/programs", input(unique(), changes)), 201);
const patch = (id: string, body: unknown, role: Role | null = ADMIN) =>
  request(role, "PATCH", `/programs/${id}`, body);

const landing = (limit = async (_: { key: string }) => ({ success: true })) =>
  createApp().request(
    "https://contoh.test/api/v1/public/landing/services",
    { headers: { "CF-Connecting-IP": "203.0.113.9" } },
    { ...env, PUBLIC_DIRECTORY_LIMITER: { limit } } as unknown as Env,
  );
const publicNames = async () =>
  publicServicesResponseSchema.parse(await (await landing()).json()).data.map(({ name }) => name);

beforeEach(prepareClients);

describe("isi awal", () => {
  it("landing memuat delapan layanan resmi menurut urutannya, tanpa login", async () => {
    await sql("UPDATE programs SET is_public = 0 WHERE created_at > 0").run();
    const response = await landing();
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const { data } = publicServicesResponseSchema.parse(await response.json());
    expect(data.map(({ name }) => name)).toEqual([
      "Assessment Kesyar'ian Bisnis",
      "Shariah Corporate Re-Modeling",
      "Pre-Assessment Business Syariah",
      "Offline Business Diagnostic Visit",
      "Opening & Stabilization Program",
      "Penataan Sistem Bisnis & Pendampingan Eksekusi",
      "SBMC Kaffah Conversion (30 Hari)",
      "Review & Redrafting Akad Syariah",
    ]);
  });
});

describe("satu sumber", () => {
  it("nama yang diubah langsung terbaca di landing dan saringan pengajuan", async () => {
    const program = await add({ isPublic: true });
    const name = unique();
    const changed = await save(patch(program.id, { name, version: program.version }));
    expect(changed).toEqual({ ...program, name, version: 2 });
    expect(await publicNames()).toContain(name);
    const filter = requestProgramsResponseSchema.parse(
      await (await request(ADMIN, "GET", "/consultation-requests/programs")).json(),
    );
    expect(filter.data).toContainEqual({ key: program.key, name });
  });

  it("yang dinonaktifkan hilang dari landing, tetapi tetap bisa disaring", async () => {
    const program = await add({ isPublic: true });
    expect(await publicNames()).toContain(program.name);
    await save(patch(program.id, { isActive: false, version: 1 }));
    expect(await publicNames()).not.toContain(program.name);
    const response = await request(ADMIN, "GET", "/consultation-requests/programs");
    expect(await response.text()).toContain(program.key);
  });

  it("yang tidak ditandai publik tidak pernah keluar", async () => {
    const program = await add({ isRequestable: true });
    expect(await publicNames()).not.toContain(program.name);
    await save(patch(program.id, { isRequestable: false, version: 1 }));
  });
});

describe("penulisan", () => {
  it("menambah di urutan terakhir dengan kunci dari server, beserta auditnya", async () => {
    const program = await add({ summary: "  Keterangan.  " });
    expect(program).toMatchObject({ summary: "Keterangan.", isActive: true, version: 1 });
    expect(program.key).toMatch(/^uji_/);
    expect((await list()).at(-1)).toEqual(program);
    const { results } = await sql(
      "SELECT action, actor_user_id FROM audit_logs WHERE entity_id = ?",
      program.id,
    ).all();
    expect(results).toEqual([{ action: "program.created", actor_user_id: ADMIN }]);
  });

  it("nama yang sama ditolak, juga bila hanya beda besar huruf", async () => {
    const [first, second] = [await add(), await add()];
    const name = first.name.toUpperCase();
    const created = await request(ADMIN, "POST", "/programs", input(name));
    expect([created.status, (await errorOf(created)).fields]).toEqual([
      400,
      { name: expect.any(String) },
    ]);
    const renamed = await patch(second.id, { name, version: 1 });
    expect(renamed.status).toBe(400);
  });

  it("dua perubahan bersamaan: satu tersimpan, satu ditolak sebagai basi", async () => {
    const program = await add();
    const results = await Promise.all(
      ["A", "B"].map((summary) => patch(program.id, { summary, version: 1 })),
    );
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const stale = await patch(program.id, { summary: "C", version: 1 });
    expect((await errorOf(stale)).code).toBe("STALE_VERSION");
    const audits = await sql(
      "SELECT COUNT(*) AS n FROM audit_logs WHERE entity_id = ? AND action = 'program.updated'",
      program.id,
    ).first("n");
    expect(audits).toBe(1);
  });

  it("penjaga versinya ada di dalam batch, bukan hanya di pemeriksaan awal", async () => {
    const { key: _key, version, ...program } = await add();
    const change = { ...program, expectedVersion: version + 1, updatedAt: 1, changed: [] };
    const actor = { userId: ADMIN, name: "Uji", permissions: new Map() };
    await expect(new D1ProgramRepository(env.DB).update(change, actor)).rejects.toMatchObject({
      code: "STALE_VERSION",
    });
  });

  it("menukar urutan dengan tetangganya, dan diam di ujung", async () => {
    const [first, second] = [await add(), await add()];
    await save(
      request(ADMIN, "POST", `/programs/${second.id}/move`, { direction: "up", version: 1 }),
    );
    expect((await list()).slice(-2).map(({ id }) => id)).toEqual([second.id, first.id]);
    const edge = await save(
      request(ADMIN, "POST", `/programs/${first.id}/move`, { direction: "down", version: 2 }),
    );
    expect(edge.version).toBe(2);
    const stale = await request(ADMIN, "POST", `/programs/${first.id}/move`, {
      direction: "up",
      version: 1,
    });
    expect(stale.status).toBe(409);
  });

  it.each([
    ["nama terlalu pendek", input("A")],
    ["nama tanpa huruf Latin", input("日本語")],
    ["ikon tidak dikenal", input("Uji ikon", { icon: "lain" })],
    ["kunci dari luar", input("Uji kunci", { key: "ibc" })],
    ["keterangan terlalu panjang", input("Uji panjang", { summary: "x".repeat(301) })],
  ])("%s ditolak", async (_name, body) => {
    expect((await request(ADMIN, "POST", "/programs", body)).status).toBe(400);
  });

  it("layanan yang tidak ada dijawab 404", async () => {
    expect((await patch("tidak-ada", { version: 1 })).status).toBe(404);
  });
});

describe("hak akses", () => {
  it("hanya pemegang master-data.manage yang mengelola", async () => {
    for (const role of ["management", "operations", "qa", "marketing", "consultant"] as const) {
      expect((await request(role, "GET", "/programs")).status).toBe(403);
      expect((await request(role, "POST", "/programs", input(unique()))).status).toBe(403);
      expect((await patch("program-ibc", { isActive: false, version: 1 }, role)).status).toBe(403);
    }
    expect((await request(null, "GET", "/programs")).status).toBe(401);
  });

  it("nama layanan untuk saringan mengikuti hak atas daftar pengajuan", async () => {
    const path = "/consultation-requests/programs";
    expect((await request("operations", "GET", path)).status).toBe(200);
    expect((await request("marketing", "GET", path)).status).toBe(403);
    const withoutClients = await customRole({ "consultation-requests.read": "all" });
    expect((await request(withoutClients, "GET", path)).status).toBe(403);
  });

  it("pengunjung yang terlalu sering ditolak, dihitung terpisah dari direktori", async () => {
    const keys: string[] = [];
    const response = await landing(async ({ key }) => {
      keys.push(key);
      return { success: false };
    });
    expect([response.status, response.headers.get("Retry-After")]).toEqual([429, "60"]);
    expect(keys).toEqual([expect.stringMatching(/^layanan-/)]);
  });
});

describe("penjaga database", () => {
  it.each([
    ["mengubah kunci", "UPDATE programs SET key = 'lain' WHERE id = 'program-ibc'"],
    ["menghapus", "DELETE FROM programs WHERE id = 'program-kaffah-conversion'"],
    [
      "menimpa",
      `INSERT OR REPLACE INTO programs (id, key, name, sort_order)
       VALUES ('program-ibc', 'ibc', 'Pengganti', 1)`,
    ],
  ])("menolak %s", async (_name, query) => {
    await expect(sql(query).run()).rejects.toThrow(/program_/);
  });
});
