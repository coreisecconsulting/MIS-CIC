import { env } from "cloudflare:workers";
import {
  auditLogPageSchema,
  clientDetailResponseSchema,
  clientFormOptionsResponseSchema,
} from "@cic/contracts";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { beforeEach, describe, expect, it } from "vitest";
import { clientStageHistory, clients } from "../src/modules/clients/infrastructure/clients.schema";
import { hashToken } from "../src/modules/identity/application/tokens";
import {
  basic,
  created,
  FULL,
  prepareClients,
  ROLES,
  type Role,
  read,
  request,
} from "./client-api";
import { addUser } from "./fixtures";

beforeEach(prepareClients);

describe("melihat rincian", () => {
  const SEES: Record<Role, string[]> = {
    "super-admin": [
      "summary",
      "identity",
      "business",
      "staffing",
      "operations",
      "financial",
      "performance",
      "system",
      "notes",
      "origin",
    ],
    management: [
      "summary",
      "identity",
      "business",
      "staffing",
      "operations",
      "financial",
      "performance",
      "system",
      "notes",
      "origin",
    ],
    operations: [
      "summary",
      "identity",
      "business",
      "staffing",
      "operations",
      "financial",
      "performance",
      "system",
      "notes",
      "origin",
    ],
    qa: ["summary", "business", "staffing", "operations", "system", "origin"],
    marketing: ["summary", "identity", "business", "staffing", "system", "notes", "origin"],
    consultant: [],
  };

  it.each(ROLES.filter((role) => role !== "consultant"))(
    "%s menerima kelompoknya saja",
    async (role) => {
      const { id } = await created("operations", basic(FULL));
      const response = await request(role, "GET", `/clients/${id}`);
      const body = await response.text();
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      const { groups } = clientDetailResponseSchema.parse(JSON.parse(body)).data;
      // Tidak ada di jawaban, bukan ada tetapi kosong.
      expect(Object.keys(groups).sort()).toEqual(SEES[role].toSorted());
      if (!SEES[role].includes("identity"))
        expect(body).not.toMatch(/Pemilik Rahasia|\+6200|Direktur/);
      if (!SEES[role].includes("financial")) expect(body).not.toMatch(/revenue|Rp10 juta|capital/);
      if (!SEES[role].includes("performance"))
        expect(body).not.toMatch(/Model bisnis rahasia|Bertumbuh/);
      if (!SEES[role].includes("operations"))
        expect(body).not.toMatch(/dailyManager|option-manager/);
      if (!SEES[role].includes("notes")) expect(body).not.toContain("lostReason");
    },
  );

  it("QA melihat klien Tidak lanjut tanpa alasannya; Marketing melihatnya", async () => {
    const { id } = await created("operations", basic());
    await env.DB.prepare(
      `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason, changed_at)
       VALUES (?, ?, 'stage-lead-in', 'stage-lost', 'Alasan rahasia', 1)`,
    )
      .bind(crypto.randomUUID(), id)
      .run();
    const qa = await request("qa", "GET", `/clients/${id}`);
    const text = await qa.text();
    expect(text).toContain('"status":"lost"');
    expect(text).not.toContain("Alasan rahasia");
    expect((await read("marketing", id)).groups.notes?.lostReason).toBe("Alasan rahasia");
  });

  it("Konsultan ditolak, dan yang tidak ada dijawab 404", async () => {
    const { id } = await created("operations", basic());
    expect((await request("consultant", "GET", `/clients/${id}`)).status).toBe(403);
    expect((await request(null, "GET", `/clients/${id}`)).status).toBe(401);
    expect((await request("super-admin", "GET", "/clients/tidak-ada")).status).toBe(404);
  });
});

describe("pilihan untuk formulir", () => {
  const options = async (role: Role) =>
    clientFormOptionsResponseSchema.parse(
      await (await request(role, "GET", "/clients/form-options")).json(),
    ).data;

  it("Operasional mendapat semuanya; Marketing hanya untuk isian yang boleh diisinya", async () => {
    const sets = async (role: Role) =>
      [...new Set((await options(role)).options.map(({ set }) => set))].sort();
    expect(await sets("operations")).toHaveLength(10);
    expect(await sets("marketing")).toEqual([
      "business_age",
      "business_ownership",
      "business_sector",
      "legal_form",
    ]);
  });

  it("PIC hanya akun Tim Pusat yang aktif, tanpa email; pilihan nonaktif tidak ada", async () => {
    await env.DB.prepare("UPDATE master_options SET is_active = 0 WHERE id = 'bidang'").run();
    const { pics, options: listed, sources } = await options("marketing");
    expect(pics.map(({ id }) => id).sort()).toEqual([
      "management",
      "marketing",
      "operations",
      "qa",
      "super-admin",
    ]);
    expect(JSON.stringify(pics)).not.toContain("@");
    expect(listed.some(({ id }) => id === "bidang")).toBe(false);
    expect(sources).toHaveLength(5);
  });
});

it("Riwayat Aktivitas menyebut kolom yang diisi, tanpa isinya", async () => {
  await created("operations", basic({ revenueRangeOptionId: "option-revenue-10m-25m" }));
  const response = await request(
    "super-admin",
    "GET",
    "/admin/audit-logs?action=client.created&pageSize=10",
  );
  const text = await response.text();
  const [latest] = auditLogPageSchema.parse(JSON.parse(text)).data;
  expect(latest?.details).toEqual([
    { label: "Diisi", value: "Nama usaha, Nama pemilik, WA pemilik, Rentang omzet" },
  ]);
  expect(text).not.toMatch(/Pemilik Rahasia|\+6200|10m-25m|Rp10/);
});

describe("izin yang tidak lengkap", () => {
  /** Peran buatan: hanya memuat izin yang disebut, dengan cakupannya. */
  async function customRole(grants: Record<string, "all" | "own">) {
    const id = crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO roles (id, key, name, is_central, created_at) VALUES (?, ?, 'Uji', 1, 0)",
      ).bind(id, id),
      ...Object.entries(grants).map(([permission, scope]) =>
        env.DB.prepare(
          "INSERT INTO role_permissions (role_id, permission_key, scope) VALUES (?, ?, ?)",
        ).bind(id, permission, scope),
      ),
    ]);
    await addUser({ id, roles: [id] });
    await env.DB.prepare(
      "INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(await hashToken(`sesi-${id}`), id, Date.now(), Date.now(), Date.now() + 3_600_000)
      .run();
    return id as Role;
  }
  const FULL_WRITE = {
    "clients.read": "all",
    "clients.identity.read": "all",
    "clients.manage": "all",
  } as const;

  it.each([
    ["mengubah, cakupan own saja", { "clients.manage": "own" }],
    ["mengubah tanpa melihat", { "clients.manage": "all" }],
    [
      "semuanya cakupan own",
      {
        ...FULL_WRITE,
        "clients.read": "own",
        "clients.identity.read": "own",
        "clients.manage": "own",
      },
    ],
    ["tanpa melihat identitas", { "clients.read": "all", "clients.manage": "all" }],
  ] as [string, Record<string, "all" | "own">][])(
    "%s: tidak bisa menambah klien maupun membaca nama Tim Pusat",
    async (_, grants) => {
      const role = await customRole(grants);
      const response = await request(role, "GET", "/clients/form-options");
      expect(response.status).toBe(403);
      expect(await response.text()).not.toContain("Nama marketing");
      expect((await request(role, "POST", "/clients", basic())).status).toBe(403);
    },
  );

  it("izin dasar yang lengkap cukup, dan izin keuangan bercakupan own tidak membuka keuangan", async () => {
    const role = await customRole({
      ...FULL_WRITE,
      "clients.financial.read": "own",
      "clients.financial.manage": "own",
    });
    expect((await request(role, "GET", "/clients/form-options")).status).toBe(200);
    const { id } = await created("operations", basic(FULL));
    expect((await read(role, id)).groups).not.toHaveProperty("financial");
    const body = basic({ revenueRangeOptionId: "option-revenue-10m-25m" });
    expect((await request(role, "POST", "/clients", body)).status).toBe(403);
  });
});

it.each([clients, clientStageHistory])("definisi tabel sama dengan migration", async (table) => {
  const { name, columns } = getTableConfig(table);
  const { results } = await env.DB.prepare(
    'SELECT name, type, "notnull" AS required, pk FROM pragma_table_info(?)',
  )
    .bind(name)
    .all<{ name: string; type: string; required: number; pk: number }>();
  expect(
    columns.map((column) => ({
      name: column.name,
      type: column.getSQLType().toUpperCase(),
      required: column.notNull,
    })),
  ).toEqual(
    results.map((column) => ({
      name: column.name,
      type: column.type,
      required: column.required === 1 || column.pk === 1,
    })),
  );
});
