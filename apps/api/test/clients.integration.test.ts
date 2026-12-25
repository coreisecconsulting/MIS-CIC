import { env } from "cloudflare:workers";
import { createClientResponseSchema, EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import {
  basic,
  count,
  create,
  created,
  errorOf,
  FULL,
  prepareClients,
  read,
  request,
  savesNothing,
} from "./client-api";
import { addUser } from "./fixtures";

const app = createApp();
beforeEach(prepareClients);

describe("menambah klien", () => {
  it("cukup tiga isian; kode, tahap, pembuat, riwayat, dan audit diisi server dalam satu simpanan", async () => {
    const before = await count();
    const input = basic();
    const { id, code } = await created("marketing", input);
    expect(code).toMatch(/^CIC-C-\d{4,}$/);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    const after = await count();
    for (const key of ["clients", "history", "audits"])
      expect(Number(after?.[key])).toBe(Number(before?.[key]) + 1);
    expect(code).toBe(`CIC-C-${String(after?.number).padStart(4, "0")}`);

    const { groups, version } = await read("operations", id);
    expect(version).toBe(1);
    expect(groups.origin).toMatchObject({
      code,
      stage: { key: "lead_in", label: "Lead masuk" },
      status: "prospect",
      createdBy: "Nama marketing",
      archivedAt: null,
    });
    expect(groups.system).toEqual({ qualification: "needs_data", intakeSource: null, pic: null });
    const history = await env.DB.prepare(
      "SELECT from_stage_id, to_stage_id, changed_by FROM client_stage_history WHERE client_id = ?",
    )
      .bind(id)
      .all();
    expect(history.results).toEqual([
      { from_stage_id: null, to_stage_id: "stage-lead-in", changed_by: "marketing" },
    ]);
    const audit = await env.DB.prepare(
      "SELECT actor_user_id, metadata_json FROM audit_logs WHERE entity_id = ?",
    )
      .bind(id)
      .first<{ actor_user_id: string; metadata_json: string }>();
    expect(audit?.actor_user_id).toBe("marketing");
    expect(JSON.parse(audit?.metadata_json ?? "")).toEqual({
      fields: ["businessName", "ownerName", "ownerPhoneE164"],
    });
  });

  it("semua isian tersimpan di kolomnya masing-masing", async () => {
    const input = basic(FULL);
    const { id } = await created("operations", input);
    const { groups } = await read("super-admin", id);
    expect(groups).toMatchObject({
      summary: { businessName: "Usaha Contoh", sector: { id: "bidang", label: "Perdagangan" } },
      identity: {
        ownerName: "Pemilik Rahasia",
        ownerPhoneE164: input.ownerPhoneE164,
        ownerPosition: "Direktur",
      },
      business: {
        ownership: { label: "Keluarga" },
        legalForm: { label: "CV" },
        businessAge: { label: "1–3 tahun" },
        city: { id: "3201" },
        employeeCount: 12,
        branchCount: 0,
      },
      staffing: { payScheme: { label: "Gaji tetap" }, dutyClarity: { label: "Sebagian" } },
      operations: { dailyManager: { label: "Owner" } },
      financial: {
        revenueRange: { id: "option-revenue-10m-25m" },
        capitalSource: { label: "Keluarga" },
      },
      performance: {
        businessModel: "Model bisnis rahasia",
        operatingPhase: { label: "Bertumbuh" },
      },
      system: {
        qualification: "qualified",
        intakeSource: { label: "Event" },
        pic: { id: "marketing", label: "Nama marketing" },
      },
      notes: { lostReason: null },
    });
  });

  it("nomornya berurutan dan tidak ganda saat beberapa orang menyimpan bersamaan", async () => {
    const start = Number((await count())?.number ?? 0);
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        created(index % 2 ? "marketing" : "operations", basic()),
      ),
    );
    expect(results.map(({ code }) => Number(code.slice(6))).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 6 }, (_, index) => start + index + 1),
    );
  });
});

describe("kiriman ulang", () => {
  it("permintaan yang sama tidak membuat klien ganda, walau isinya sudah diubah", async () => {
    const input = basic();
    const first = await created("marketing", input);
    const before = await count();
    for (const change of [
      {},
      { requestId: input.requestId.toUpperCase() },
      { businessName: "Nama Lain", ownerPhoneE164: "+6200999999999" },
    ]) {
      const again = await create("marketing", { ...input, ...change });
      expect(again).toEqual({ status: "existing", id: first.id, code: first.code });
    }
    expect(await count()).toEqual(before);
    expect((await read("marketing", first.id)).groups.summary?.businessName).toBe("Usaha Contoh");
  });

  it("bersamaan pun hanya satu yang tersimpan, dan semuanya mendapat klien yang sama", async () => {
    const before = Number((await count())?.clients);
    const input = basic({ confirmSamePhone: true });
    const results = await Promise.all(Array.from({ length: 5 }, () => create("operations", input)));
    expect(Number((await count())?.clients)).toBe(before + 1);
    expect(results.filter(({ status }) => status === "created")).toHaveLength(1);
    expect(new Set(results.map((result) => "id" in result && result.id)).size).toBe(1);
  });

  it("ID permintaan milik orang lain tidak membuka kliennya", async () => {
    const input = basic();
    const mine = await created("operations", input);
    const other = await create("marketing", { ...input, confirmSamePhone: true });
    expect(other.status).toBe("created");
    expect("id" in other && other.id).not.toBe(mine.id);
  });
});

describe("nomor WA yang sudah dipakai", () => {
  it("diperingatkan lebih dulu, lalu tersimpan setelah dikonfirmasi", async () => {
    const input = basic({ businessName: "Usaha Pertama" });
    const { code } = await created("marketing", input);
    const second = {
      ...basic({ businessName: "Usaha Kedua" }),
      ownerPhoneE164: input.ownerPhoneE164,
    };
    const response = await savesNothing(() => request("marketing", "POST", "/clients", second));
    expect(response.status).toBe(200);
    expect(createClientResponseSchema.parse(await response.json()).data).toEqual({
      status: "same-phone",
      matches: [{ code, businessName: "Usaha Pertama", isArchived: false }],
    });
    // Permintaan yang sama, kini dengan konfirmasi.
    expect((await create("marketing", { ...second, confirmSamePhone: true })).status).toBe(
      "created",
    );
  });

  it("ditulis dengan pemisah lain tetap dikenali", async () => {
    const input = basic();
    await created("marketing", input);
    const spaced = input.ownerPhoneE164.replace(/^(\+62)(\d{4})/, "$1 $2-");
    expect((await create("marketing", basic({ ownerPhoneE164: spaced }))).status).toBe(
      "same-phone",
    );
  });
});

describe("yang ditolak", () => {
  it.each([
    ["paySchemeOptionId", "option-pay-salary"],
    ["dutyClarityOptionId", "option-duty-yes"],
    ["dailyManagerOptionId", "option-manager-owner"],
    ["revenueRangeOptionId", "option-revenue-lt-5m"],
    ["capitalSourceOptionId", "option-capital-bank-loan"],
    ["businessModel", "Model"],
    ["operatingPhaseOptionId", "option-phase-stable"],
    ["revenueRangeOptionId", null],
  ])("Marketing mengisi %s = %s", async (field, value) => {
    const response = await savesNothing(() =>
      request("marketing", "POST", "/clients", basic({ [field]: value })),
    );
    expect(response.status).toBe(403);
  });

  it.each([
    "createdBy",
    "created_by",
    "code",
    "stage",
    "crmStageId",
    "id",
    "createdAt",
    "version",
    "lostReason",
    "archivedAt",
  ])("%s dari luar", async (field) => {
    const response = await savesNothing(() =>
      request("super-admin", "POST", "/clients", basic({ [field]: "x" })),
    );
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
  });

  it.each([
    ["nama usaha kosong", { businessName: " " }, "businessName"],
    ["nama pemilik kosong", { ownerName: "" }, "ownerName"],
    ["karakter kendali di nama", { businessName: "ab\u0000cd" }, "businessName"],
    ["nama tak terlihat", { ownerName: "\u200b\u200b\u200b" }, "ownerName"],
    ["pembalik arah tulisan", { ownerPosition: "Dir\u202eektur" }, "ownerPosition"],
    ["karakter kendali di model bisnis", { businessModel: "a\u0000b" }, "businessModel"],
    ["WA tanpa kode negara", { ownerPhoneE164: "0812000001" }, "ownerPhoneE164"],
    ["jumlah karyawan pecahan", { employeeCount: 1.5 }, "employeeCount"],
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
    ["PIC yang tidak ada", { picUserId: "tidak-ada" }, "picUserId"],
    ["tanpa ID permintaan", { requestId: undefined }, "requestId"],
  ])("%s, dengan pesan di isiannya", async (_, change, field) => {
    const response = await savesNothing(() =>
      request("operations", "POST", "/clients", basic(change)),
    );
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
  });

  it("pilihan nonaktif", async () => {
    await env.DB.prepare("UPDATE master_options SET is_active = 0 WHERE id = 'bidang'").run();
    const response = await savesNothing(() =>
      request("operations", "POST", "/clients", basic({ sectorOptionId: "bidang" })),
    );
    expect((await errorOf(response)).fields).toHaveProperty("sectorOptionId");
  });

  it.each(["management", "qa", "consultant"] as const)("%s menambah klien", async (role) => {
    const response = await savesNothing(() => request(role, "POST", "/clients", basic()));
    expect(response.status).toBe(403);
    expect((await request(role, "GET", "/clients/form-options")).status).toBe(403);
  });

  it("tanpa login, dari situs lain, dan atas nama pengguna yang sudah berganti", async () => {
    const attempts = [
      [401, () => request(null, "POST", "/clients", basic())],
      [
        403,
        () =>
          request("operations", "POST", "/clients", basic(), { "Sec-Fetch-Site": "cross-site" }),
      ],
      [
        409,
        () =>
          request("operations", "POST", "/clients", basic(), {
            [EXPECTED_ACTOR_HEADER]: "marketing",
          }),
      ],
      [
        409,
        () => request("operations", "POST", "/clients", basic(), { [EXPECTED_ACTOR_HEADER]: "" }),
      ],
    ] as const;
    for (const [status, attempt] of attempts)
      expect((await savesNothing(attempt)).status).toBe(status);
  });
});

describe("rujukan yang berubah sesudah diperiksa membatalkan seluruh simpanan", () => {
  /** `change` dijalankan orang lain tepat sebelum batch penyimpanan, yang berisi lebih dari 4 perintah. */
  const racing = (change: string) =>
    new Proxy(env.DB, {
      get(target, name) {
        const value = Reflect.get(target, name);
        if (name !== "batch") return typeof value === "function" ? value.bind(target) : value;
        return async (statements: D1PreparedStatement[]) => {
          if (statements.length > 4) await target.prepare(change).run();
          return target.batch(statements);
        };
      },
    });

  it.each([
    [
      "pilihan",
      "UPDATE master_options SET is_active = 0 WHERE id = 'bidang'",
      "sectorOptionId",
      "bidang",
    ],
    [
      "sumber",
      "UPDATE intake_sources SET is_active = 0 WHERE id = 'source-other'",
      "intakeSourceId",
      "source-other",
    ],
    [
      "PIC",
      "UPDATE users SET status = 'disabled' WHERE id = 'pic-sementara'",
      "picUserId",
      "pic-sementara",
    ],
  ])("%s dinonaktifkan", async (_, change, field, value) => {
    await addUser({ id: "pic-sementara", roles: ["role-operations"] });
    const response = await savesNothing(async () =>
      app.request(
        "/api/v1/clients",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Sec-Fetch-Site": "same-origin",
            Cookie: "__Host-cic_session=sesi-operations",
            [EXPECTED_ACTOR_HEADER]: "operations",
          },
          body: JSON.stringify(basic({ [field]: value })),
        },
        { ...env, DB: racing(change) },
      ),
    );
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
    await env.DB.batch([
      env.DB.prepare("UPDATE intake_sources SET is_active = 1"),
      env.DB.prepare("DELETE FROM user_roles WHERE user_id = 'pic-sementara'"),
      env.DB.prepare("DELETE FROM users WHERE id = 'pic-sementara'"),
    ]);
  });
});
