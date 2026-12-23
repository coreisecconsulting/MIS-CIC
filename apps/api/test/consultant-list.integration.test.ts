import { env } from "cloudflare:workers";
import {
  type ConsultantListQuery,
  consultantExportPageSchema,
  consultantExportQuerySchema,
  consultantFilterOptionsResponseSchema,
  consultantListQuerySchema,
  consultantPageSchema,
  type Permission,
  type Scope,
} from "@cic/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { type Actor, mergePermissions } from "../src/kernel/actor";
import { exportStatement } from "../src/modules/consultants/infrastructure/d1-consultant-export-reader";
import {
  D1ConsultantListReader,
  listStatements,
} from "../src/modules/consultants/infrastructure/d1-consultant-list-reader";
import { addUser, clearIdentity } from "./fixtures";

type Seed = {
  name: string;
  city?: string;
  origin?: string;
  batch?: string;
  skills?: string[];
  available?: boolean;
  archived?: boolean;
  createdAt?: number;
};

/** Nomor urut menentukan kode, email `kontak{n}@…`, dan WA `+62812000000{n}`. */
async function seed(people: Seed[]) {
  await env.DB.batch(
    people.flatMap((person, index) => {
      const n = index + 1;
      const { city = "3201", origin = "o-akbs", batch = "b-1", skills = ["e-sdm"] } = person;
      return [
        env.DB.prepare(
          `INSERT INTO users (id, realm, email, email_normalized, full_name, phone_e164, created_at, updated_at)
           VALUES (?1, 'internal', ?2, ?2, ?3, ?4, 0, 0)`,
        ).bind(
          `u${n}`,
          `kontak${n}@rahasia.test`,
          person.name,
          `+62812${String(n).padStart(7, "0")}`,
        ),
        env.DB.prepare(
          `INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
             class_origin_option_id, cohort_option_id, joined_on, is_available,
             availability_confirmed_at, internal_notes, archived_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'male', ?, ?, ?, '2026-01-01', ?, 0, 'catatan-internal', ?, ?, 0)`,
        ).bind(
          `c${n}`,
          `CIC-K-${String(n).padStart(4, "0")}`,
          `u${n}`,
          `Panggil${n}`,
          city,
          origin,
          batch,
          person.available === false ? 0 : 1,
          person.archived ? 1 : null,
          person.createdAt ?? n,
        ),
        ...skills.map((skill) =>
          env.DB.prepare("INSERT INTO consultant_options VALUES (?, ?)").bind(`c${n}`, skill),
        ),
      ];
    }),
  );
}

async function actorWith(role: string): Promise<Actor> {
  const { results } = await env.DB.prepare(
    "SELECT permission_key, scope FROM role_permissions WHERE role_id = ?",
  )
    .bind(role)
    .all<{ permission_key: Permission; scope: Scope }>();
  return {
    userId: "user-actor",
    name: "Pelaku Contoh",
    permissions: mergePermissions(results.map((row) => [row.permission_key, row.scope])),
  };
}
const get = (actor: Actor, path = "") =>
  createApp({ resolveActor: async () => actor }).request(`/api/v1/consultants${path}`, {}, env);

let operations: Actor;
let qa: Actor;
async function list(query: Record<string, string> = {}, actor = operations) {
  const response = await get(actor, `?${new URLSearchParams(query)}`);
  expect(response.status).toBe(200);
  const { data, meta } = consultantPageSchema.parse(await response.json());
  return { names: data.map((row) => row.name), data, meta };
}

beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: "user-actor" });
  await env.DB.batch(
    [
      ["o-akbs", "class_origin", "AKBS", 1, 1],
      ["o-kelas", "class_origin", "Kelas CORe ISEC", 2, 1],
      ["b-1", "batch", "Angkatan 1", 1, 1],
      ["b-2", "batch", "Angkatan 2", 2, 1],
      ["e-sdm", "expertise", "SDM", 1, 1],
      ["e-legal", "expertise", "Legal, Akad", 2, 1],
      ["e-old", "expertise", "Lama", 3, 0],
      ["s-kuliner", "business_sector", "Kuliner", 1, 1],
    ].map((row) =>
      env.DB.prepare(
        `INSERT INTO master_options (id, set_key, label, code, sort_order, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?1, ?4, ?5, 0, 0)`,
      ).bind(...row),
    ),
  );
  operations = await actorWith("role-operations");
  qa = await actorWith("role-qa");
});

describe("isi daftar", () => {
  it("bawaan: aktif dan bersedia, urut nama tanpa membedakan huruf besar, tanpa kontak", async () => {
    await seed([
      { name: "citra", skills: ["e-legal", "e-sdm", "s-kuliner"] },
      { name: "Budi" },
      { name: "Sibuk", available: false },
      { name: "Arsip", archived: true },
    ]);
    const response = await get(operations);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    const text = await response.text();
    const page = consultantPageSchema.parse(JSON.parse(text));
    expect(page.data.map((row) => row.name)).toEqual(["Budi", "citra"]);
    expect(page.meta).toEqual({ page: 1, pageSize: 25, total: 2 });
    expect(page.data[1]).toEqual({
      id: "c1",
      code: "CIC-K-0001",
      name: "citra",
      nickname: "Panggil1",
      cityCode: "3201",
      cityName: expect.any(String),
      provinceCode: "32",
      provinceName: "Jawa Barat",
      cohortLabel: "Angkatan 1",
      expertise: ["SDM", "Legal, Akad"],
      isAvailable: true,
      archivedAt: null,
      version: 1,
    });
    // Juga untuk pengelola: kontak dan catatan hanya ada di rincian.
    expect(text).not.toMatch(/rahasia\.test|\+62812|catatan-internal/);
  });

  it("setiap filter, sendiri dan digabung", async () => {
    await seed([
      { name: "A", city: "3171" },
      { name: "B", origin: "o-kelas", skills: ["e-legal"] },
      { name: "C", available: false },
      { name: "D", archived: true, available: false },
      { name: "E", city: "3171", origin: "o-kelas", skills: ["e-legal", "e-sdm"] },
    ]);
    expect((await list({ province: "31" })).names).toEqual(["A", "E"]);
    expect((await list({ classOrigin: "o-kelas" })).names).toEqual(["B", "E"]);
    expect((await list({ expertise: "e-legal" })).names).toEqual(["B", "E"]);
    expect((await list({ availability: "unavailable" })).names).toEqual(["C"]);
    expect((await list({ availability: "all" })).names).toEqual(["A", "B", "C", "E"]);
    expect((await list({ status: "archived", availability: "all" })).names).toEqual(["D"]);
    const both = await list({ province: "31", expertise: "e-legal", q: "e" });
    expect(both.names).toEqual(["E"]);
    expect(both.meta.total).toBe(1);
  });

  it.each([
    ["name:asc", ["Ani", "Budi", "Citra"]],
    ["name:desc", ["Citra", "Budi", "Ani"]],
    ["cohort:asc", ["Budi", "Ani", "Citra"]],
    ["province:asc", ["Citra", "Ani", "Budi"]],
    ["createdAt:desc", ["Budi", "Citra", "Ani"]],
  ])("urutan %s", async (sort, names) => {
    await seed([
      { name: "Ani", batch: "b-2", createdAt: 1 },
      { name: "Budi", city: "3578", createdAt: 3 },
      { name: "Citra", batch: "b-2", city: "3171", createdAt: 2 },
    ]);
    expect((await list({ sort })).names).toEqual(names);
  });

  it.each(["name:asc", "name:desc", "cohort:asc", "province:asc", "createdAt:desc"])(
    "halaman urutan %s tidak mengulang atau melewatkan baris walau nilainya sama",
    async (sort) => {
      await seed(Array.from({ length: 23 }, () => ({ name: "Nama Sama", createdAt: 5 })));
      const ids: string[] = [];
      for (const page of ["1", "2", "3"]) {
        const { data, meta } = await list({ sort, page, pageSize: "10" });
        expect(meta).toEqual({ page: Number(page), pageSize: 10, total: 23 });
        ids.push(...data.map((row) => row.id));
      }
      expect(ids).toHaveLength(23);
      expect(new Set(ids).size).toBe(23);
      expect((await list({ sort, page: "4", pageSize: "10" })).data).toEqual([]);
    },
  );

  it.each([
    "pageSize=20",
    "sort=email:asc",
    "province=",
    "searchContacts=true",
    "email=a",
    "page=0",
  ])("menolak parameter %s", async (query) => {
    expect((await get(operations, `?${query}`)).status).toBe(400);
  });
});

describe("pencarian dan hak akses", () => {
  beforeEach(() => seed([{ name: "Rahma 100%" }, { name: "Dewi" }]));

  it("mencari nama, panggilan, dan kode; tanda khusus dianggap huruf biasa", async () => {
    expect((await list({ q: "RAHMA" }, qa)).names).toEqual(["Rahma 100%"]);
    expect((await list({ q: "panggil2" }, qa)).names).toEqual(["Dewi"]);
    expect((await list({ q: "cic-k-0002" }, qa)).names).toEqual(["Dewi"]);
    expect((await list({ q: "%" }, qa)).names).toEqual(["Rahma 100%"]);
    expect((await list({ q: "_" }, qa)).names).toEqual([]);
  });

  const contacts = ["kontak2@rahasia.test", "+62 812-0000-002", "08120000002", "628120000002"];
  it.each(contacts)("%s menemukan orangnya hanya untuk pemegang izin kolom", async (q) => {
    expect((await list({ q })).names).toEqual(["Dewi"]);
    for (const role of ["role-qa", "role-marketing"]) {
      const { data, meta } = await list({ q }, await actorWith(role));
      expect({ data, total: meta.total }).toEqual({ data: [], total: 0 });
    }
  });

  it("izin kelola dan ekspor tidak membuka pencarian kontak", async () => {
    const actor: Actor = {
      ...qa,
      permissions: new Map([
        ["consultants.read", "all"],
        ["consultants.manage", "all"],
        ["consultants.export", "all"],
      ]),
    };
    expect((await list({ q: "rahasia.test" }, actor)).meta.total).toBe(0);
  });

  it("catatan internal tidak pernah dicari, juga untuk Super Admin", async () => {
    const admin = await actorWith("role-super-admin");
    expect((await list({ q: "catatan-internal" }, admin)).meta.total).toBe(0);
  });

  it("isi daftar sama untuk semua peran pembaca", async () => {
    const expected = (await list()).data;
    for (const role of ["role-super-admin", "role-management", "role-qa", "role-marketing"])
      expect((await list({}, await actorWith(role))).data).toEqual(expected);
  });

  it("Konsultan (scope own) ditolak di daftar dan pilihan filter", async () => {
    const consultant = await actorWith("role-consultant");
    const response = await get(consultant);
    expect(response.status).toBe(403);
    expect(await response.text()).not.toMatch(/Rahma|Dewi|total/);
    expect((await get(consultant, "/filter-options")).status).toBe(403);
  });

  it("pilihan filter: hanya kelas dan expertise aktif, juga untuk QA", async () => {
    const { data } = consultantFilterOptionsResponseSchema.parse(
      await (await get(qa, "/filter-options")).json(),
    );
    expect(data.map((option) => option.id)).toEqual(["o-akbs", "o-kelas", "e-sdm", "e-legal"]);
  });
});

describe("biaya query", () => {
  const reader = new D1ConsultantListReader(env.DB);
  const parse = (query: object) => consultantListQuerySchema.parse(query) as ConsultantListQuery;

  it("satu batch berisi dua pernyataan, berapa pun barisnya", async () => {
    await seed(Array.from({ length: 12 }, (_, index) => ({ name: `Orang ${index}` })));
    const batch = vi.spyOn(env.DB, "batch");
    const { data } = await reader.list(parse({ pageSize: 50 }), { searchContacts: true });
    expect(data).toHaveLength(12);
    expect(batch).toHaveBeenCalledOnce();
    expect(batch.mock.calls[0]?.[0]).toHaveLength(2);
    batch.mockRestore();
  });

  it.each([
    ["bawaan", {}, "ix_consultants_available"],
    ["expertise", { expertise: "e-sdm" }, "ix_consultants_available"],
    [
      "semua ketersediaan per provinsi",
      { province: "32", availability: "all" },
      "ix_consultants_city",
    ],
  ])("%s memakai index", async (_, query, index) => {
    const { rows, total } = listStatements(parse(query), { searchContacts: true });
    for (const { sql, args } of [rows, total]) {
      const { results } = await env.DB.prepare(`EXPLAIN QUERY PLAN ${sql}`)
        .bind(...args)
        .all<{ detail: string }>();
      expect(results.map((row) => row.detail).join("\n")).toContain(index);
    }
  });
});

describe("ekspor CSV", () => {
  function send(
    body: unknown = {},
    actor: Actor | null = operations,
    site = "same-origin",
    expected = actor?.userId ?? "",
  ) {
    return createApp({ resolveActor: async () => actor }).request(
      "/api/v1/consultants/export",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Sec-Fetch-Site": site,
          "X-Expected-Actor": expected,
        },
        body: JSON.stringify(body),
      },
      env,
    );
  }

  async function exportPage(body: unknown = {}, actor = operations) {
    const response = await send(body, actor);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    return consultantExportPageSchema.parse(await response.json());
  }

  it.each([
    ["role-super-admin", 200],
    ["role-management", 200],
    ["role-operations", 200],
    ["role-qa", 403],
    ["role-marketing", 403],
    ["role-consultant", 403],
    ["role-member", 403],
  ])("%s mendapat status %s", async (role, status) => {
    expect((await send({}, await actorWith(role))).status).toBe(status);
  });

  it("menolak sesi kosong, lintas situs, dan cakupan own", async () => {
    expect((await send({}, null)).status).toBe(401);
    expect((await send({}, operations, "cross-site")).status).toBe(403);
    expect((await send({}, operations, "same-origin", "different-user")).status).toBe(409);
    const own = { ...operations, permissions: new Map(operations.permissions) };
    own.permissions.set("consultants.export", "own");
    expect((await send({}, own)).status).toBe(403);
    expect((await send({ cursor: { code: "CIC-K-0001", auditId: 999 } })).status).toBe(400);
    expect((await send({ cursor: { code: "salah", auditId: 1 } })).status).toBe(400);
  });

  it("kontak diproyeksikan terpisah, catatan dan tautan pribadi tidak keluar", async () => {
    await seed([{ name: "A" }]);
    const privatePage = await exportPage({ q: "kontak1@rahasia.test" });
    expect(privatePage.data[0]).toMatchObject({
      email: "kontak1@rahasia.test",
      classOriginCode: "o-akbs",
      expertiseCodes: "e-sdm",
    });
    expect(JSON.stringify(privatePage)).not.toContain("catatan-internal");
    const unprivileged = { ...operations, permissions: new Map(operations.permissions) };
    unprivileged.permissions.delete("consultants.private.read");
    const publicPage = await exportPage({}, unprivileged);
    expect(publicPage.includesContacts).toBe(false);
    expect(publicPage.data).toHaveLength(1);
    expect(publicPage.data[0]).not.toHaveProperty("email");
    expect(publicPage.data[0]).not.toHaveProperty("phoneE164");
    expect((await exportPage({ q: "kontak1@rahasia.test" }, unprivileged)).data).toEqual([]);
    expect(
      exportStatement(consultantExportQuerySchema.parse({ q: "+62812" }), false).sql,
    ).not.toMatch(/email|phone_e164|internal_notes|personal_meeting_url/);
  });

  it("memakai gabungan pencarian, provinsi, asal kelas, expertise, ketersediaan, dan arsip", async () => {
    await seed([
      { name: "Sama B", archived: true, available: false },
      { name: "Sama A", archived: true, available: false },
      { name: "Sama C", archived: true, available: false, city: "3171" },
      { name: "Sama D", archived: true, available: false, origin: "o-kelas" },
      { name: "Sama E", archived: true, available: false, skills: ["e-legal"] },
      { name: "Sama F", archived: true },
      { name: "Sama G", available: false },
      { name: "Lain", archived: true, available: false },
    ]);
    const { data } = await exportPage({
      q: "Sama",
      province: "32",
      classOrigin: "o-akbs",
      expertise: "e-sdm",
      availability: "unavailable",
      status: "archived",
      sort: "name:desc",
    });
    expect(data.map((row) => row.name)).toEqual(["Sama B", "Sama A"]);
  });

  it("ekspor kosong berhenti dan mencatat awal tanpa istilah pencarian", async () => {
    expect(await exportPage({ q: "rahasia.test" })).toMatchObject({ data: [], nextCursor: null });
    const audit = await env.DB.prepare(
      "SELECT metadata_json FROM audit_logs WHERE action = 'consultant.exported'",
    ).all();
    expect(audit.results).toEqual([{ metadata_json: null }]);
  });

  it("semua pengurutan daftar memakai kursor 200 baris tanpa duplikasi dan satu audit per ekspor", async () => {
    await seed(
      Array.from({ length: 203 }, (_, i) => ({
        name: i % 3 === 0 ? "sama" : i % 3 === 1 ? "SAMA" : "Lain",
        createdAt: i % 4,
        batch: i % 2 ? "b-1" : "b-2",
        city: i % 2 ? "3201" : "3171",
        archived: i === 202,
        available: i !== 201,
      })),
    );
    const sorts = [
      "name:asc",
      "name:desc",
      "cohort:asc",
      "province:asc",
      "createdAt:desc",
    ] as const;
    for (const sort of sorts) {
      const first = await exportPage({ sort });
      expect(first.data).toHaveLength(200);
      expect(first.nextCursor).not.toBeNull();
      const second = await exportPage({ sort, cursor: first.nextCursor });
      expect(second.data).toHaveLength(1);
      expect(second.nextCursor).toBeNull();
      const listCodes = [];
      for (let page = 1; page <= 5; page++) {
        const { data } = await list({ sort, page: String(page), pageSize: "50" });
        listCodes.push(...data.map((item) => item.code));
      }
      expect([...first.data, ...second.data].map((row) => row.code)).toEqual(listCodes);
    }
    const { total } =
      (await env.DB.prepare(
        "SELECT COUNT(*) AS total FROM audit_logs WHERE action = 'consultant.exported'",
      ).first<{ total: number }>()) ?? {};
    expect(total).toBe(sorts.length);
    const first = await exportPage();
    await addUser({ id: "actor-lain" });
    const other = { ...operations, userId: "actor-lain" };
    expect((await send({ cursor: first.nextCursor }, other)).status).toBe(400);

    const query = consultantExportQuerySchema.parse({ sort: "name:asc" });
    const { sql, args } = exportStatement(query, true);
    const plan = await env.DB.prepare(sql)
      .bind(...args)
      .all();
    expect(plan.results).toHaveLength(201);
    console.info(
      "T6 local D1 export page",
      JSON.stringify({
        rowsRead: plan.meta.rows_read,
        sqlMs: plan.meta.duration,
        parameters: args.length,
        sqlBytes: new TextEncoder().encode(sql).length,
      }),
    );
  });
});
