import { env } from "cloudflare:workers";
import {
  auditLogPageSchema,
  type ClientDetail,
  clientVersionResponseSchema,
  EXPECTED_ACTOR_HEADER,
  type UpdateClientResult,
  updateClientResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  basic,
  created,
  customRole,
  errorOf,
  FULL,
  prepareClients,
  type Role,
  read,
  request,
} from "./client-api";
import { addUser } from "./fixtures";

const app = createApp();
beforeEach(prepareClients);

type Row = Record<string, unknown> & { version: number };
const rowOf = async (id: string) =>
  (await env.DB.prepare("SELECT * FROM clients WHERE id = ?").bind(id).first<Row>()) as Row;
const historyOf = async (id: string) =>
  (
    await env.DB.prepare("SELECT * FROM client_stage_history WHERE client_id = ? ORDER BY rowid")
      .bind(id)
      .all()
  ).results;
const auditOf = async (id: string) =>
  (
    await env.DB.prepare(
      "SELECT action, actor_user_id AS actor, metadata_json AS metadata FROM audit_logs WHERE entity_id = ? AND action <> 'client.created' ORDER BY rowid",
    )
      .bind(id)
      .all<{ action: string; actor: string; metadata: string | null }>()
  ).results;
/** Semua yang tidak boleh berubah saat sebuah permintaan ditolak. */
const stateOf = async (id: string) => ({
  row: await rowOf(id),
  history: await historyOf(id),
  audit: await auditOf(id),
});
async function changesNothing(id: string, attempt: () => Promise<Response>) {
  const before = await stateOf(id);
  const response = await attempt();
  expect(await stateOf(id)).toEqual(before);
  return response;
}
const patch = (role: Role | null, id: string, body: Record<string, unknown>) =>
  request(role, "PATCH", `/clients/${id}`, { version: 1, ...body });
const updated = async (
  role: Role,
  id: string,
  body: Record<string, unknown>,
): Promise<UpdateClientResult> => {
  const response = await patch(role, id, body);
  expect(response.status, await response.clone().text()).toBe(200);
  return updateClientResponseSchema.parse(await response.json()).data;
};
const setArchived = (role: Role | null, id: string, action: "archive" | "restore", version = 1) =>
  request(role, "POST", `/clients/${id}/${action}`, { version });
const move = (id: string, from: string, to: string, reason: string | null = null) =>
  env.DB.prepare(
    `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason, changed_at)
     VALUES (?, ?, ?, ?, ?, 1)`,
  )
    .bind(crypto.randomUUID(), id, from, to, reason)
    .run();
const full = async () => (await created("operations", basic(FULL))).id;

describe("mengubah klien", () => {
  it("hanya menulis kolom yang berubah, menaikkan versi, dan mencatat namanya saja", async () => {
    const id = await full();
    const before = await rowOf(id);
    const result = await updated("marketing", id, {
      businessName: "Nama Baru",
      ownerPosition: null,
      // Sama dengan sekarang, jadi bukan perubahan.
      branchCount: 0,
    });
    expect(result).toEqual({ status: "updated", version: 2 });
    const after = await rowOf(id);
    expect(after).toEqual({
      ...before,
      business_name: "Nama Baru",
      owner_position: null,
      version: 2,
      updated_at: after.updated_at,
    });
    expect(Number(after.updated_at)).toBeGreaterThanOrEqual(Number(before.updated_at));
    const [audit, ...rest] = await auditOf(id);
    expect(rest).toEqual([]);
    expect(audit).toMatchObject({ action: "client.updated", actor: "marketing" });
    expect(JSON.parse(audit?.metadata ?? "")).toEqual({
      fields: ["businessName", "ownerPosition"],
    });
  });

  it("setiap isian bisa diubah dan dikosongkan oleh Operasional", async () => {
    const { id } = await created("operations", basic());
    const { ownerPosition: _, ...values } = FULL;
    await updated("operations", id, values);
    const filled = (await read("super-admin", id)).groups;
    expect(filled.financial?.revenueRange?.id).toBe(FULL.revenueRangeOptionId);
    expect(filled.performance?.businessModel).toBe(FULL.businessModel);
    expect(filled.business?.city).toMatchObject({ id: "3201", provinceCode: "32" });
    expect(filled.system).toMatchObject({ qualification: "qualified", pic: { id: "marketing" } });
    const nothing = Object.fromEntries(
      Object.keys(values)
        .filter((field) => field !== "qualification")
        .map((field) => [field, null]),
    );
    await updated("operations", id, { ...nothing, version: 2 });
    const row = await rowOf(id);
    expect([
      row.city_code,
      row.revenue_range_option_id,
      row.pic_user_id,
      row.business_model,
    ]).toEqual([null, null, null, null]);
    expect(row.business_name).toBe("Usaha Contoh");
  });

  it("tanpa perubahan nyata tidak menulis apa pun", async () => {
    const id = await full();
    const response = await changesNothing(id, () =>
      patch("operations", id, { businessName: "Usaha Contoh", picUserId: "marketing" }),
    );
    expect(updateClientResponseSchema.parse(await response.json()).data).toEqual({
      status: "updated",
      version: 1,
    });
  });

  it("identitas, pembuat, waktu dibuat, tahap, dan riwayat tetap", async () => {
    const id = await full();
    await move(id, "stage-lead-in", "stage-follow-up");
    const before = await stateOf(id);
    await updated("operations", id, { businessName: "Lain", version: before.row.version });
    const after = await stateOf(id);
    for (const column of ["id", "code", "created_by", "created_at", "crm_stage_id", "lost_reason"])
      expect(after.row[column]).toEqual(before.row[column]);
    expect(after.history).toEqual(before.history);
  });

  it("klien Tidak lanjut tetap bisa dilengkapi, tanpa mengubah alasannya", async () => {
    const { id } = await created("operations", basic());
    await move(id, "stage-lead-in", "stage-lost", "Alasan rahasia");
    await updated("marketing", id, { businessName: "Tetap Bisa" });
    expect(await rowOf(id)).toMatchObject({
      lost_reason: "Alasan rahasia",
      crm_stage_id: "stage-lost",
    });
  });
});

describe("kolom yang tidak boleh dilihat atau diubah", () => {
  const HIDDEN = {
    paySchemeOptionId: "option-pay-salary",
    dutyClarityOptionId: "option-duty-yes",
    dailyManagerOptionId: "option-manager-owner",
    revenueRangeOptionId: "option-revenue-lt-5m",
    capitalSourceOptionId: "option-capital-bank-loan",
    businessModel: "Diam-diam",
    operatingPhaseOptionId: "option-phase-stable",
  };
  it.each(Object.entries(HIDDEN))(
    "Marketing menyebut %s ditolak, juga bila kosong",
    async (field, value) => {
      const id = await full();
      for (const sent of [value, null]) {
        const response = await changesNothing(id, () =>
          patch("marketing", id, { businessName: "Ikut", [field]: sent }),
        );
        expect(response.status).toBe(403);
        expect(await response.text()).not.toMatch(/rahasia|option-/i);
      }
    },
  );

  it.each([
    "createdBy",
    "code",
    "stage",
    "crmStageId",
    "id",
    "createdAt",
    "updatedAt",
    "lostReason",
    "archivedAt",
    "archived_at",
  ])("%s dari luar ditolak", async (field) => {
    const id = await full();
    const response = await changesNothing(id, () =>
      patch("super-admin", id, { businessName: "Ikut", [field]: "x" }),
    );
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
  });

  it.each([
    [
      "mengubah bercakupan own",
      { "clients.read": "all", "clients.identity.read": "all", "clients.manage": "own" },
    ],
    [
      "melihat bercakupan own",
      { "clients.read": "own", "clients.identity.read": "all", "clients.manage": "all" },
    ],
    ["mengubah tanpa melihat", { "clients.manage": "all" }],
  ] as [string, Record<string, "all" | "own">][])("%s ditolak", async (_, grants) => {
    const role = await customRole(grants);
    const id = await full();
    const response = await changesNothing(id, () => patch(role, id, { businessName: "Ikut" }));
    expect(response.status).toBe(403);
  });

  it("tanpa hak atas identitas, WA tidak bisa diganti atau ditebak lewat peringatannya", async () => {
    const role = await customRole({ "clients.read": "all", "clients.manage": "all" });
    const id = await full();
    const { owner_phone_e164: phone } = await rowOf(await full());
    const response = await changesNothing(id, () => patch(role, id, { ownerPhoneE164: phone }));
    expect(response.status).toBe(403);
    expect((await updated(role, id, { businessName: "Boleh" })).status).toBe("updated");
  });
});

describe("dua orang sekaligus", () => {
  it("versi lama ditolak tanpa menyebut apa yang berubah", async () => {
    const id = await full();
    await updated("operations", id, { revenueRangeOptionId: null });
    const response = await changesNothing(id, () =>
      patch("marketing", id, { businessName: "Usang" }),
    );
    expect(response.status).toBe(409);
    const error = await errorOf(response);
    expect(error.code).toBe("STALE_VERSION");
    expect(JSON.stringify(error)).not.toMatch(/omzet|revenue|keuangan/i);
  });

  it("dari beberapa penyimpanan bersamaan, tepat satu yang berhasil dan tercatat", async () => {
    const id = await full();
    const responses = await Promise.all([
      patch("operations", id, { businessName: "Aa" }),
      patch("marketing", id, { businessName: "Bb" }),
      patch("super-admin", id, { ownerName: "Cc" }),
      setArchived("operations", id, "archive"),
      setArchived("super-admin", id, "archive"),
    ]);
    expect(responses.filter(({ status }) => status === 200)).toHaveLength(1);
    for (const { status } of responses) expect([200, 409, 422]).toContain(status);
    expect((await rowOf(id)).version).toBe(2);
    expect(await auditOf(id)).toHaveLength(1);
  });

  it("kiriman ulang sesudah jawabannya hilang tidak mencatat dua kali", async () => {
    const id = await full();
    await updated("operations", id, { businessName: "Sekali" });
    expect((await patch("operations", id, { businessName: "Sekali" })).status).toBe(409);
    expect(await auditOf(id)).toHaveLength(1);
  });
});

describe("rujukan", () => {
  it.each([
    [
      "pilihan dari kelompok lain",
      { legalFormOptionId: "option-ownership-family" },
      "legalFormOptionId",
    ],
    ["pilihan yang tidak ada", { sectorOptionId: "tidak-ada" }, "sectorOptionId"],
    ["kota yang tidak ada", { cityCode: "0000" }, "cityCode"],
    ["sumber yang tidak ada", { intakeSourceId: "tidak-ada" }, "intakeSourceId"],
    ["PIC konsultan", { picUserId: "consultant" }, "picUserId"],
    ["PIC nonaktif", { picUserId: "pusat-nonaktif" }, "picUserId"],
    ["nama usaha kosong", { businessName: " " }, "businessName"],
    ["nama usaha null", { businessName: null }, "businessName"],
    ["kelayakan null", { qualification: null }, "qualification"],
    ["karakter tak terlihat", { ownerName: "a\u200bb" }, "ownerName"],
  ])("%s ditolak di isiannya", async (_, change, field) => {
    const id = await full();
    const response = await changesNothing(id, () => patch("operations", id, change));
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
  });

  it("pilihan dan PIC lama yang sudah nonaktif boleh dipertahankan, tetapi tidak dipilih lagi", async () => {
    await addUser({ id: "pic-lama", roles: ["role-operations"] });
    const { id } = await created(
      "operations",
      basic({ sectorOptionId: "bidang", picUserId: "pic-lama" }),
    );
    const other = await created("operations", basic());
    await env.DB.batch([
      env.DB.prepare("UPDATE master_options SET is_active = 0 WHERE id = 'bidang'"),
      env.DB.prepare("UPDATE users SET status = 'disabled' WHERE id = 'pic-lama'"),
    ]);
    await updated("operations", id, {
      businessName: "Tetap",
      sectorOptionId: "bidang",
      picUserId: "pic-lama",
    });
    expect(await rowOf(id)).toMatchObject({ sector_option_id: "bidang", pic_user_id: "pic-lama" });
    for (const change of [{ sectorOptionId: "bidang" }, { picUserId: "pic-lama" }])
      expect(
        (await changesNothing(other.id, () => patch("operations", other.id, change))).status,
      ).toBe(400);
  });

  it.each([
    [
      "pilihan",
      "UPDATE master_options SET is_active = 0 WHERE id = 'bidang'",
      { sectorOptionId: "bidang" },
    ],
    [
      "PIC",
      "UPDATE users SET status = 'disabled' WHERE id = 'pic-balapan'",
      { picUserId: "pic-balapan" },
    ],
    ["arsip", "UPDATE clients SET archived_at = 1 WHERE id = ?", { businessName: "Telat" }],
  ])("%s berubah tepat sebelum tersimpan: tidak ada yang tersimpan", async (_, change, body) => {
    await addUser({ id: "pic-balapan", roles: ["role-operations"] }).catch(() => {});
    await env.DB.prepare("UPDATE users SET status = 'active' WHERE id = 'pic-balapan'").run();
    const { id } = await created("operations", basic());
    const statement = change.includes("?")
      ? env.DB.prepare(change).bind(id)
      : env.DB.prepare(change);
    const racing = new Proxy(env.DB, {
      get(target, name) {
        const value = Reflect.get(target, name);
        if (name !== "batch") return typeof value === "function" ? value.bind(target) : value;
        return async (statements: D1PreparedStatement[]) => {
          // Batch penyimpanan berisi tiga perintah: ubah, penjaga, dan audit.
          if (statements.length === 3) await statement.run();
          return target.batch(statements);
        };
      },
    });
    const response = await app.request(
      `/api/v1/clients/${id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Sec-Fetch-Site": "same-origin",
          Cookie: "__Host-cic_session=sesi-operations",
          [EXPECTED_ACTOR_HEADER]: "operations",
        },
        body: JSON.stringify({ version: 1, ...body }),
      },
      { ...env, DB: racing },
    );
    expect([400, 409]).toContain(response.status);
    expect(await rowOf(id)).toMatchObject({ version: 1, business_name: "Usaha Contoh" });
    expect(await auditOf(id)).toEqual([]);
  });
});

describe("nomor WA", () => {
  it("diperingatkan hanya bila diganti menjadi milik klien lain, lalu pengguna memutuskan", async () => {
    const first = await created("operations", basic({ businessName: "Usaha Pertama" }));
    const id = await full();
    const { owner_phone_e164: taken } = await rowOf(first.id);
    const { owner_phone_e164: own } = await rowOf(id);
    const response = await changesNothing(id, () =>
      patch("marketing", id, { ownerPhoneE164: taken, businessName: "Ikut" }),
    );
    expect(updateClientResponseSchema.parse(await response.json()).data).toEqual({
      status: "same-phone",
      matches: [{ code: first.code, businessName: "Usaha Pertama", isArchived: false }],
    });
    const other = await rowOf(first.id);
    await updated("marketing", id, { ownerPhoneE164: taken, confirmSamePhone: true });
    expect((await rowOf(id)).owner_phone_e164).toBe(taken);
    expect(await rowOf(first.id)).toEqual(other);
    // Nomornya sendiri, atau mengubah hal lain, tidak memperingatkan.
    expect((await updated("marketing", id, { businessName: "Lain", version: 2 })).status).toBe(
      "updated",
    );
    expect((await updated("marketing", id, { ownerPhoneE164: own, version: 3 })).status).toBe(
      "updated",
    );
  });
});

describe("arsip dan pulihkan", () => {
  it("menyembunyikan klien tanpa menyentuh data, tahap, atau riwayatnya", async () => {
    const id = await full();
    await move(id, "stage-lead-in", "stage-follow-up");
    const before = await stateOf(id);
    const archived = await setArchived("operations", id, "archive");
    expect(clientVersionResponseSchema.parse(await archived.json()).data).toEqual({ version: 2 });
    const during = await rowOf(id);
    expect(during.archived_at).toEqual(expect.any(Number));
    expect(
      (await changesNothing(id, () => patch("operations", id, { businessName: "X y", version: 2 })))
        .status,
    ).toBe(422);
    expect(
      (await changesNothing(id, () => setArchived("operations", id, "archive", 2))).status,
    ).toBe(422);

    expect((await setArchived("super-admin", id, "restore", 2)).status).toBe(200);
    const after = await stateOf(id);
    expect(after.row).toEqual({ ...before.row, version: 3, updated_at: after.row.updated_at });
    expect(after.history).toEqual(before.history);
    expect(after.audit.map(({ action, actor, metadata }) => [action, actor, metadata])).toEqual([
      ["client.archived", "operations", null],
      ["client.restored", "super-admin", null],
    ]);
    expect(
      (await changesNothing(id, () => setArchived("operations", id, "restore", 3))).status,
    ).toBe(422);
  });

  it("berpindah antara daftar aktif dan arsip", async () => {
    const mark = `uji${crypto.randomUUID().slice(0, 8)}`;
    const { id } = await created("operations", basic({ businessName: mark }));
    const total = async (archive: string) => {
      const response = await request("qa", "POST", "/clients/search", { q: mark, archive });
      return ((await response.json()) as { meta: { total: number } }).meta.total;
    };
    expect([await total("active"), await total("archived")]).toEqual([1, 0]);
    await setArchived("operations", id, "archive");
    expect([await total("active"), await total("archived")]).toEqual([0, 1]);
    await setArchived("operations", id, "restore", 2);
    expect([await total("active"), await total("archived")]).toEqual([1, 0]);
  });

  it.each(["management", "marketing", "qa", "consultant"] as const)("%s ditolak", async (role) => {
    const id = await full();
    for (const action of ["archive", "restore"] as const)
      expect((await changesNothing(id, () => setArchived(role, id, action))).status).toBe(403);
  });

  it.each([
    ["arsip bercakupan own", { "clients.read": "all", "clients.archive": "own" }],
    ["arsip tanpa melihat", { "clients.archive": "all" }],
  ] as [string, Record<string, "all" | "own">][])("%s ditolak", async (_, grants) => {
    const role = await customRole(grants);
    const id = await full();
    expect((await changesNothing(id, () => setArchived(role, id, "archive"))).status).toBe(403);
  });

  it("isian lain di permintaan arsip ditolak", async () => {
    const id = await full();
    const response = await changesNothing(id, () =>
      request("operations", "POST", `/clients/${id}/archive`, { version: 1, archivedAt: 5 }),
    );
    expect(response.status).toBe(400);
  });
});

describe("siapa yang ditolak di semua endpoint", () => {
  it.each(["management", "qa", "consultant"] as const)("%s mengubah klien", async (role) => {
    const id = await full();
    expect((await changesNothing(id, () => patch(role, id, { businessName: "Ikut" }))).status).toBe(
      403,
    );
  });

  it("tanpa login, dari situs lain, akun yang berganti, klien yang tidak ada, dan hapus permanen", async () => {
    const id = await full();
    const body = { version: 1, businessName: "Ikut" };
    const send = (headers: Record<string, string>) =>
      request("operations", "PATCH", `/clients/${id}`, body, headers);
    const attempts = [
      [401, () => patch(null, id, { businessName: "Ikut" })],
      [401, () => setArchived(null, id, "archive")],
      [403, () => send({ "Sec-Fetch-Site": "cross-site" })],
      [409, () => send({ [EXPECTED_ACTOR_HEADER]: "marketing" })],
      [409, () => send({ [EXPECTED_ACTOR_HEADER]: "" })],
      [404, () => patch("operations", "tidak-ada", { businessName: "Ikut" })],
      [404, () => setArchived("operations", "tidak-ada", "archive")],
      [404, () => request("super-admin", "DELETE", `/clients/${id}`)],
      [400, () => patch("operations", id, {})],
      [400, () => patch("operations", id, { businessName: "Ikut", version: "1" })],
    ] as const;
    for (const [status, attempt] of attempts)
      expect((await changesNothing(id, attempt)).status).toBe(status);
  });

  it("izin yang dicabut di antara dua permintaan langsung berlaku", async () => {
    const role = await customRole({
      "clients.read": "all",
      "clients.identity.read": "all",
      "clients.manage": "all",
    });
    const id = await full();
    await updated(role, id, { businessName: "Masih Boleh" });
    await env.DB.prepare("DELETE FROM user_roles WHERE user_id = ?").bind(role).run();
    const response = await changesNothing(id, () =>
      patch(role, id, { businessName: "Tidak", version: 2 }),
    );
    expect(response.status).toBe(403);
  });
});

it("Riwayat Aktivitas menyebut tindakan dan kolomnya, tanpa isinya", async () => {
  const id = await full();
  await updated("operations", id, { revenueRangeOptionId: null, ownerName: "Nama Sangat Rahasia" });
  const response = await request(
    "super-admin",
    "GET",
    "/admin/audit-logs?action=client.updated&pageSize=10",
  );
  const text = await response.text();
  expect(auditLogPageSchema.parse(JSON.parse(text)).data[0]?.details).toEqual([
    { label: "Diubah", value: "Nama pemilik, Rentang omzet" },
  ]);
  expect(text).not.toMatch(/Sangat Rahasia|10m-25m/);
});

it("jawaban rincian sesudah diubah tetap mengikuti hak pembacanya", async () => {
  const id = await full();
  await updated("operations", id, { ownerName: "Pemilik Baru" });
  const qa: ClientDetail = await read("qa", id);
  expect(qa.version).toBe(2);
  expect(JSON.stringify(qa)).not.toMatch(/Pemilik Baru|revenue/);
});
