import { env } from "cloudflare:workers";
import {
  type ClientPage,
  clientFilterOptionsResponseSchema,
  clientPageSchema,
  clientSearchSchema,
  EXPECTED_ACTOR_HEADER,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { searchStatements } from "../src/modules/clients/infrastructure/d1-client-list-reader";
import {
  basic,
  created,
  customRole,
  errorOf,
  prepareClients,
  type Role,
  request,
} from "./client-api";

beforeEach(prepareClients);

const search = async (role: Role, body: Record<string, unknown> = {}): Promise<ClientPage> => {
  const response = await request(role, "POST", "/clients/search", body);
  expect(response.status, await response.clone().text()).toBe(200);
  return clientPageSchema.parse(await response.json());
};
const names = ({ data }: ClientPage) => data.map(({ businessName }) => businessName);
const counts = ({ stageCounts }: ClientPage) =>
  Object.fromEntries(stageCounts.filter(({ total }) => total > 0).map((s) => [s.key, s.total]));

/** Klien tidak bisa dihapus, jadi setiap test mencari kata yang hanya ada di miliknya. */
const word = () => `uji${crypto.randomUUID().slice(0, 8)}`;
const move = (id: string, from: string, to: string, reason: string | null = null) =>
  env.DB.prepare(
    `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason, changed_at)
     VALUES (?, ?, ?, ?, ?, 1)`,
  )
    .bind(crypto.randomUUID(), id, from, to, reason)
    .run();
const archive = (id: string) =>
  env.DB.prepare("UPDATE clients SET archived_at = 1 WHERE id = ?").bind(id).run();

describe("mencari", () => {
  it("menurut nama usaha dan kode, tanpa peduli huruf besar", async () => {
    const mark = word();
    const { code } = await created("marketing", basic({ businessName: `Kopi ${mark}` }));
    expect(names(await search("qa", { q: `KOPI ${mark}` }))).toEqual([`Kopi ${mark}`]);
    expect(names(await search("qa", { q: code.toLowerCase() }))).toEqual([`Kopi ${mark}`]);
    expect(names(await search("qa", { q: "%" }))).toEqual([]);
    expect(names(await search("qa", { q: "' OR 1=1 --" }))).toEqual([]);
  });

  it("menurut nama pemilik dan WA hanya untuk yang boleh melihatnya", async () => {
    const mark = word();
    const owner = `Pemilik ${mark}`;
    const phone = `+62888${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
    await created(
      "operations",
      basic({ businessName: "Usaha Tanpa Petunjuk", ownerName: owner, ownerPhoneE164: phone }),
    );
    const guesses = [owner, mark, phone, phone.slice(1), `0${phone.slice(3)}`, phone.slice(3, 9)];
    for (const q of guesses) {
      for (const role of ["super-admin", "management", "operations", "marketing"] as const)
        expect((await search(role, { q })).data.map(({ ownerName }) => ownerName)).toContain(owner);
      // Tidak hanya barisnya: jumlah dan jumlah per tahap juga tidak memberi petunjuk.
      const qa = await search("qa", { q });
      expect(qa).toMatchObject({ data: [], meta: { total: 0 } });
      expect(counts(qa)).toEqual({});
    }
  });
});

describe("yang dikirim", () => {
  it("QA tidak menerima nama pemilik; WA tidak dikirim ke siapa pun", async () => {
    const mark = word();
    const input = basic({
      businessName: mark,
      revenueRangeOptionId: "option-revenue-10m-25m",
      businessModel: "Model rahasia",
    });
    await created("operations", input);
    for (const role of ["super-admin", "management", "operations", "marketing", "qa"] as const) {
      const response = await request(role, "POST", "/clients/search", { q: mark });
      const text = await response.text();
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(text.includes("Pemilik Rahasia")).toBe(role !== "qa");
      expect(text).not.toMatch(/ownerPhone|\+6200|10m-25m|Model rahasia|lostReason/);
      expect(text).toContain(mark);
    }
  });

  it("alasan tidak lanjut tidak ikut dikirim maupun dicari", async () => {
    const mark = word();
    const { id } = await created("operations", basic({ businessName: mark }));
    await move(id, "stage-lead-in", "stage-lost", `Alasan ${mark}x`);
    expect((await search("super-admin", { q: `${mark}x` })).meta.total).toBe(0);
    const found = await search("super-admin", { q: mark });
    expect(found.data[0]).toMatchObject({ status: "lost", stage: { key: "lost" } });
    expect(JSON.stringify(found)).not.toContain("Alasan");
  });
});

describe("menyaring", () => {
  it("setiap saringan bekerja sendiri dan bersama-sama", async () => {
    const mark = word();
    const match = await created(
      "operations",
      basic({
        businessName: `${mark} cocok`,
        sectorOptionId: "bidang",
        cityCode: "3201",
        qualification: "qualified",
        intakeSourceId: "source-event",
        picUserId: "marketing",
      }),
    );
    await created("operations", basic({ businessName: `${mark} lain` }));
    await move(match.id, "stage-lead-in", "stage-assessment");
    const filters = {
      sector: "bidang",
      province: "32",
      qualification: "qualified",
      source: "source-event",
      pic: "marketing",
      stage: "assessment",
      status: "client",
    };
    for (const filter of [
      ...Object.entries(filters).map(([key, value]) => ({ [key]: value })),
      filters,
    ])
      expect(names(await search("qa", { q: mark, ...filter })), JSON.stringify(filter)).toEqual([
        `${mark} cocok`,
      ]);
    expect((await search("qa", { q: mark, ...filters, province: "31" })).meta.total).toBe(0);
    expect((await search("qa", { q: mark, stage: "tidak-ada" })).meta.total).toBe(0);
  });

  it("yang terarsip hanya tampil di arsip", async () => {
    const mark = word();
    const { id } = await created("operations", basic({ businessName: `${mark} arsip` }));
    await created("operations", basic({ businessName: `${mark} aktif` }));
    await archive(id);
    expect(names(await search("marketing", { q: mark }))).toEqual([`${mark} aktif`]);
    const archived = await search("marketing", { q: mark, archive: "archived" });
    expect(names(archived)).toEqual([`${mark} arsip`]);
    expect(archived.data[0]?.archivedAt).not.toBeNull();
  });

  it("jumlah per tahap mengikuti saringan lain, tetapi bukan saringan tahap", async () => {
    const mark = word();
    const ids = [];
    for (const name of ["a", "b", "c"])
      ids.push((await created("operations", basic({ businessName: `${mark} ${name}` }))).id);
    await move(String(ids[0]), "stage-lead-in", "stage-follow-up");
    const all = await search("qa", { q: mark });
    expect(all.stageCounts).toHaveLength(11);
    expect(counts(all)).toEqual({ lead_in: 2, follow_up: 1 });
    expect(all.meta.total).toBe(3);
    const one = await search("qa", { q: mark, stage: "follow_up" });
    expect(counts(one)).toEqual({ lead_in: 2, follow_up: 1 });
    expect(one.meta.total).toBe(1);
    expect(counts(await search("qa", { q: mark, status: "client" }))).toEqual({});
  });
});

describe("mengurutkan dan membagi halaman", () => {
  it("setiap urutan pasti, dan halaman tidak mengulang atau melewatkan klien", async () => {
    const mark = word();
    const ids: Record<string, string> = {};
    for (const name of ["b", "A", "c", ...Array.from({ length: 9 }, (_, i) => `d${i}`)]) {
      const { id } = await created("operations", basic({ businessName: `${mark} ${name}` }));
      ids[name] = id;
    }
    await move(String(ids.b), "stage-lead-in", "stage-follow-up");
    const list = async (sort: string) => {
      const pages = [1, 2].map((page) => search("qa", { q: mark, sort, page, pageSize: 10 }));
      const [first, second] = await Promise.all(pages);
      if (!first || !second) throw new Error("Halaman tidak ada");
      expect([first.data.length, second.data.length]).toEqual([10, 2]);
      expect([first.meta.total, second.meta.total]).toEqual([12, 12]);
      const all = [...names(first), ...names(second)].map((name) => name.slice(mark.length + 1));
      expect(new Set(all).size).toBe(12);
      return all;
    };
    expect((await list("name:asc")).slice(0, 3)).toEqual(["A", "b", "c"]);
    expect((await list("name:desc")).slice(-3)).toEqual(["c", "b", "A"]);
    expect((await list("stage:asc")).at(-1)).toBe("b");
    await list("createdAt:desc");
    await list("createdAt:asc");
  });

  it("nama dan waktu yang sama tetap punya urutan pasti", async () => {
    const mark = word();
    const ids = [];
    for (let i = 0; i < 12; i += 1)
      ids.push((await created("operations", basic({ businessName: mark }))).id);
    for (const sort of ["name:asc", "name:desc"]) {
      const pages = [];
      for (const page of [1, 2])
        pages.push(...(await search("qa", { q: mark, sort, page, pageSize: 10 })).data);
      expect(pages.map(({ id }) => id)).toEqual(ids.toSorted());
    }
  });

  it("halaman di luar jangkauan kosong, tetapi jumlahnya tetap benar", async () => {
    const mark = word();
    await created("operations", basic({ businessName: mark }));
    const page = await search("qa", { q: mark, page: 9 });
    expect(page).toMatchObject({ data: [], meta: { page: 9, total: 1 } });
  });
});

describe("yang ditolak", () => {
  it.each([
    ["urut menurut pemilik", { sort: "ownerName:asc" }],
    ["urut menurut WA", { sort: "ownerPhoneE164:asc" }],
    ["urut menurut omzet", { sort: "revenue:asc" }],
    ["saring menurut omzet", { revenueRangeOptionId: "option-revenue-10m-25m" }],
    ["saring menurut fase usaha", { operatingPhaseOptionId: "option-phase-growing" }],
    ["saring menurut pengelola harian", { dailyManagerOptionId: "option-manager-owner" }],
    ["saring menurut WA", { ownerPhoneE164: "+6200" }],
    ["saring menurut alasan", { lostReason: "x" }],
    ["ukuran halaman bebas", { pageSize: 5000 }],
    ["halaman nol", { page: 0 }],
    ["pencarian terlalu panjang", { q: "x".repeat(101) }],
    ["status tidak dikenal", { status: "semua" }],
  ])("%s, untuk semua peran", async (_, body) => {
    for (const role of ["super-admin", "qa"] as const) {
      const response = await request(role, "POST", "/clients/search", body);
      expect(response.status).toBe(400);
      expect((await errorOf(response)).fields).toHaveProperty(Object.keys(body)[0] ?? "");
    }
  });

  it("isi yang tidak dikirim sebagai JSON ditolak, bukan dijawab tanpa saringan", async () => {
    for (const type of ["text/plain", "application/x-www-form-urlencoded", "application/json-x"]) {
      const response = await request(
        "qa",
        "POST",
        "/clients/search",
        { q: "x" },
        { "Content-Type": type },
      );
      expect(response.status).toBe(400);
      expect(await response.text()).not.toContain("stageCounts");
    }
  });

  it("konsultan, tanpa login, dan akun yang sudah berganti", async () => {
    expect((await request("consultant", "POST", "/clients/search", {})).status).toBe(403);
    expect((await request("consultant", "GET", "/clients/filter-options")).status).toBe(403);
    expect((await request(null, "POST", "/clients/search", {})).status).toBe(401);
    expect((await request(null, "GET", "/clients/filter-options")).status).toBe(401);
    const other = { [EXPECTED_ACTOR_HEADER]: "marketing" };
    const swapped = await request("operations", "POST", "/clients/search", {}, other);
    expect(swapped.status).toBe(409);
    expect(await swapped.text()).not.toContain("stageCounts");
  });

  it.each([
    ["melihat bercakupan own", { "clients.read": "own", "clients.identity.read": "own" }],
    ["identitas tanpa melihat klien", { "clients.identity.read": "all" }],
  ] as [string, Record<string, "all" | "own">][])("%s", async (_, grants) => {
    const role = await customRole(grants);
    expect((await request(role, "POST", "/clients/search", {})).status).toBe(403);
    expect((await request(role, "GET", "/clients/filter-options")).status).toBe(403);
  });

  it("identitas bercakupan own tidak membuka nama pemilik atau pencariannya", async () => {
    const role = await customRole({ "clients.read": "all", "clients.identity.read": "own" });
    const owner = word();
    const mark = word();
    await created("operations", basic({ businessName: mark, ownerName: owner }));
    expect((await search(role, { q: owner })).meta.total).toBe(0);
    expect((await search(role, { q: mark })).data[0]).not.toHaveProperty("ownerName");
  });
});

it("pilihan saringan: semua tahap, dan PIC hanya yang benar-benar dipakai", async () => {
  await created("operations", basic({ picUserId: "marketing" }));
  const response = await request("qa", "GET", "/clients/filter-options");
  const text = await response.text();
  const { data } = clientFilterOptionsResponseSchema.parse(JSON.parse(text));
  expect(data.stages).toHaveLength(11);
  expect(data.stages[0]).toEqual({ id: "lead_in", label: "Lead masuk" });
  expect(data.sources).toHaveLength(5);
  const pics = data.pics.map(({ id }) => id);
  expect(pics).toContain("marketing");
  expect(pics).not.toContain("consultant");
  expect(pics).not.toContain("qa");
  expect(text).not.toContain("@");
});

describe("rencana query", () => {
  const plan = async (changes: Record<string, unknown>) => {
    const { rows, stages } = searchStatements(clientSearchSchema.parse(changes), {
      seesOwner: true,
    });
    const details = [];
    for (const { sql, args } of [rows, stages]) {
      const { results } = await env.DB.prepare(`EXPLAIN QUERY PLAN ${sql}`)
        .bind(...args)
        .all<{ detail: string }>();
      details.push(results.map(({ detail }) => detail).join("\n"));
    }
    return details;
  };

  it("daftar bawaan membaca index sesuai urutannya dan berhenti di batas halaman", async () => {
    const [rows, stages] = await plan({});
    expect(rows).toMatch(/SCAN c USING (COVERING )?INDEX ix_clients_created/);
    expect(stages).toMatch(/c USING (COVERING )?INDEX ix_clients_stage/);
  });

  it.each([
    ["tahap", { stage: "lead_in" }, "ix_clients_stage"],
    ["status", { status: "prospect" }, "ix_clients_stage"],
    ["PIC", { pic: "marketing" }, "ix_clients_pic"],
  ])("saringan %s memakai index", async (_, filter, index) => {
    expect((await plan(filter))[0]).toContain(index);
  });
});
