import { env } from "cloudflare:workers";
import { permissionSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { addUser, admin, clearIdentity } from "../../../../test/fixtures";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, StaleVersionError, ValidationError } from "../../../kernel/app-error";
import { createCreateConsultant } from "../application/create-consultant";
import type { AccountChoice, ConsultantDraft } from "../application/ports";
import { D1ConsultantRepository } from "./d1-consultant-repository";

const repo = new D1ConsultantRepository(env.DB);
const AT = Date.parse("2026-12-23T03:00:00Z");

async function addOption(id: string, set: string, isActive = true) {
  await env.DB.prepare(
    `INSERT INTO master_options (id, set_key, code, label, sort_order, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, ?, 0, 0)`,
  )
    .bind(id, set, id, `Label ${id}`, isActive ? 1 : 0)
    .run();
}

const draft = (id: string): ConsultantDraft => ({
  id,
  nickname: "Contoh",
  gender: "female",
  cityCode: "3201",
  classOriginOptionId: "opt-origin",
  cohortOptionId: "opt-batch",
  expertiseIds: ["opt-skill-1", "opt-skill-2"],
  businessSectorIds: ["opt-sector"],
  serviceProvinceCodes: ["32", "31"],
  currentActivity: null,
  joinedOn: "2026-01-15",
  isAvailable: true,
  isHiddenOnLanding: false,
  personalMeetingUrl: null,
  internalNotes: "Catatan contoh",
});

const newAccount = (id: string, extra: Partial<{ email: string; phoneE164: string | null }> = {}) =>
  ({
    kind: "new",
    account: {
      id,
      name: `Nama ${id}`,
      email: `${id}@contoh.test`,
      phoneE164: "+6281200000001",
      ...extra,
    },
  }) satisfies AccountChoice;

const one = <Row>(sql: string, ...args: unknown[]) =>
  env.DB.prepare(sql)
    .bind(...args)
    .first<Row>();
const count = async (sql: string, ...args: unknown[]) =>
  (await one<{ total: number }>(sql, ...args))?.total ?? -1;

beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  await addUser({ id: admin.userId });
  for (const [id, set] of [
    ["opt-origin", "class_origin"],
    ["opt-batch", "batch"],
    ["opt-skill-1", "expertise"],
    ["opt-skill-2", "expertise"],
    ["opt-sector", "business_sector"],
  ] as const)
    await addOption(id, set);
});

describe("migration 0006", () => {
  it("memberi izin konsultan persis seperti yang disetujui", async () => {
    const { results } = await env.DB.prepare(
      `SELECT role_id, permission_key, scope FROM role_permissions
       WHERE permission_key LIKE 'consultants.%' ORDER BY role_id, permission_key`,
    ).all<{ role_id: string; permission_key: string; scope: string }>();
    const grants = results.map((row) => `${row.role_id} ${row.permission_key} ${row.scope}`);
    expect(grants).toEqual([
      "role-consultant consultants.manage own",
      "role-consultant consultants.read own",
      "role-management consultants.export all",
      "role-management consultants.private.read all",
      "role-management consultants.read all",
      "role-marketing consultants.read all",
      "role-operations consultants.export all",
      "role-operations consultants.manage all",
      "role-operations consultants.private.read all",
      "role-operations consultants.read all",
      "role-qa consultants.read all",
      "role-super-admin consultants.export all",
      "role-super-admin consultants.manage all",
      "role-super-admin consultants.private.read all",
      "role-super-admin consultants.read all",
    ]);
  });

  it("setiap izin yang dibagikan dikenali aplikasi", async () => {
    const { results } = await env.DB.prepare(
      "SELECT DISTINCT permission_key FROM role_permissions",
    ).all<{ permission_key: string }>();
    for (const { permission_key } of results)
      expect(permissionSchema.safeParse(permission_key).success).toBe(true);
  });

  it.each([
    ["kode tidak sesuai format", "code", "'K-1'"],
    ["jenis kelamin lain", "gender", "'other'"],
    ["tanggal salah format", "joined_on", "'15-01-2026'"],
    ["status bersedia bukan 0 atau 1", "is_available", "2"],
    ["tautan rapat bukan https", "personal_meeting_url", "'http://contoh.test'"],
    ["kota yang tidak ada", "city_code", "'9999'"],
    ["pilihan yang tidak ada", "cohort_option_id", "'tidak-ada'"],
  ])("menolak %s", async (_, column, value) => {
    await addUser({ id: "user-c" });
    const values: Record<string, string> = {
      id: "'c1'",
      code: "'CIC-K-0001'",
      user_id: "'user-c'",
      nickname: "'A'",
      gender: "'male'",
      city_code: "'3201'",
      class_origin_option_id: "'opt-origin'",
      cohort_option_id: "'opt-batch'",
      joined_on: "'2026-01-15'",
      is_available: "1",
      availability_confirmed_at: "0",
      is_hidden_on_landing: "0",
      created_at: "0",
      updated_at: "0",
    };
    values[column] = value;
    const sql = `INSERT INTO consultants (${Object.keys(values).join(", ")})
      VALUES (${Object.values(values).join(", ")})`;
    await expect(env.DB.prepare(sql).run()).rejects.toThrow();
  });
});

describe("membuat profil dengan akun baru", () => {
  it("menyimpan akun nonaktif, peran, kode, profil, pilihan, wilayah, dan audit sekaligus", async () => {
    const first = await repo.create(draft("c-1"), newAccount("user-1"), admin, AT);
    expect(first).toEqual({ code: "CIC-K-0001", userId: "user-1" });

    const user = await one<Record<string, unknown>>(
      "SELECT realm, status, disabled_reason, phone_e164, email_normalized FROM users WHERE id = 'user-1'",
    );
    expect(user).toEqual({
      realm: "internal",
      status: "disabled",
      disabled_reason: "belum-diaktifkan",
      phone_e164: "+6281200000001",
      email_normalized: "user-1@contoh.test",
    });
    expect(
      await count(
        "SELECT COUNT(*) AS total FROM user_roles WHERE user_id = 'user-1' AND role_id = 'role-consultant'",
      ),
    ).toBe(1);

    const saved = await repo.findById("c-1");
    expect(saved).toMatchObject({
      code: "CIC-K-0001",
      userId: "user-1",
      expertiseIds: ["opt-skill-1", "opt-skill-2"],
      businessSectorIds: ["opt-sector"],
      serviceProvinceCodes: ["31", "32"],
      isAvailable: true,
      availabilityConfirmedAt: AT,
      archivedAt: null,
      version: 1,
    });
    expect(await repo.findByUserId("user-1")).toEqual(saved);

    const { results } = await env.DB.prepare(
      "SELECT action, entity_id FROM audit_logs ORDER BY id",
    ).all();
    expect(results).toEqual([
      { action: "user.created", entity_id: "user-1" },
      { action: "consultant.created", entity_id: "c-1" },
    ]);

    const second = await repo.create(
      draft("c-2"),
      newAccount("user-2", { phoneE164: "+60123456789" }),
      admin,
      AT,
    );
    expect(second.code).toBe("CIC-K-0002");
  });

  it("email yang sudah dipakai tidak mengubah akun itu dan tidak menyimpan apa pun", async () => {
    await addUser({ id: "user-lama", roles: ["role-qa"] });
    await addUser({ id: "member-lama", realm: "member" });
    const before = await one("SELECT * FROM users WHERE id = 'user-lama'");

    for (const email of [
      "user-lama@contoh.test",
      "USER-LAMA@contoh.test",
      "member-lama@contoh.test",
    ]) {
      const error = await repo
        .create(draft("c-1"), newAccount("user-baru", { email }), admin, AT)
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).fields).toEqual({
        email: "Email ini sudah dipakai akun lain.",
      });
    }

    expect(await one("SELECT * FROM users WHERE id = 'user-lama'")).toEqual(before);
    expect(
      await count("SELECT COUNT(*) AS total FROM user_roles WHERE user_id = 'user-lama'"),
    ).toBe(1);
    expect(await count("SELECT COUNT(*) AS total FROM consultants")).toBe(0);
    expect(await count("SELECT COUNT(*) AS total FROM audit_logs")).toBe(0);
    // Nomor urut tidak terpakai oleh batch yang gagal.
    expect((await repo.create(draft("c-1"), newAccount("user-baru"), admin, AT)).code).toBe(
      "CIC-K-0001",
    );
  });

  it("nomor WA ganda ditolak tanpa menyebut pemiliknya", async () => {
    await repo.create(draft("c-1"), newAccount("user-1"), admin, AT);
    const error = await repo
      .create(draft("c-2"), newAccount("user-2"), admin, AT)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ValidationError);
    const fields = (error as ValidationError).fields;
    expect(fields).toEqual({ phoneE164: "Nomor WA ini sudah dipakai akun lain." });
    expect(JSON.stringify(fields)).not.toContain("user-1");
    expect(await count("SELECT COUNT(*) AS total FROM users WHERE id = 'user-2'")).toBe(0);
    expect(await count("SELECT COUNT(*) AS total FROM consultants")).toBe(1);
  });

  it("akun tanpa nomor WA boleh lebih dari satu", async () => {
    await repo.create(draft("c-1"), newAccount("user-1", { phoneE164: null }), admin, AT);
    await repo.create(draft("c-2"), newAccount("user-2", { phoneE164: null }), admin, AT);
    expect(await count("SELECT COUNT(*) AS total FROM consultants")).toBe(2);
  });
});

describe("menautkan akun yang ada", () => {
  it("menambah peran Konsultan tanpa mengubah status, kontak, atau peran lain", async () => {
    await addUser({ id: "user-lama", roles: ["role-qa"] });
    const candidate = await repo.findAccountCandidate("user-lama");
    expect(candidate).toEqual({ realm: "internal", hasProfile: false, version: 1 });

    await repo.create(
      draft("c-1"),
      { kind: "existing", userId: "user-lama", userVersion: 1 },
      admin,
      AT,
    );
    const user = await one<Record<string, unknown>>(
      "SELECT status, version FROM users WHERE id = 'user-lama'",
    );
    expect(user).toEqual({ status: "active", version: 2 });
    const { results } = await env.DB.prepare(
      "SELECT role_id FROM user_roles WHERE user_id = 'user-lama' ORDER BY role_id",
    ).all();
    expect(results).toEqual([{ role_id: "role-consultant" }, { role_id: "role-qa" }]);
    expect(await repo.findAccountCandidate("user-lama")).toEqual({
      realm: "internal",
      hasProfile: true,
      version: 2,
    });
  });

  it("menolak versi akun yang usang dan akun member, tanpa menyimpan apa pun", async () => {
    await addUser({ id: "user-lama" });
    await addUser({ id: "member-lama", realm: "member" });
    for (const choice of [
      { kind: "existing", userId: "user-lama", userVersion: 7 },
      { kind: "existing", userId: "member-lama", userVersion: 1 },
    ] as const)
      await expect(repo.create(draft("c-1"), choice, admin, AT)).rejects.toBeInstanceOf(
        StaleVersionError,
      );
    expect(await count("SELECT COUNT(*) AS total FROM consultants")).toBe(0);
    expect(await count("SELECT COUNT(*) AS total FROM user_roles")).toBe(0);
  });

  it("menolak akun yang sudah punya profil, dan nomor urut tidak terpakai", async () => {
    await repo.create(draft("c-1"), newAccount("user-1"), admin, AT);
    await expect(
      repo.create(draft("c-2"), { kind: "existing", userId: "user-1", userVersion: 1 }, admin, AT),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    expect(await count("SELECT COUNT(*) AS total FROM consultants")).toBe(1);
    expect(
      await one("SELECT last_value FROM number_sequences WHERE scope_key = 'consultant'"),
    ).toEqual({
      last_value: 1,
    });
  });
});

describe("pilihan yang berubah sesudah divalidasi", () => {
  const nothingSaved = async () => {
    expect(await count("SELECT COUNT(*) AS total FROM consultants")).toBe(0);
    expect(await count("SELECT COUNT(*) AS total FROM users WHERE id = 'user-1'")).toBe(0);
    expect(await count("SELECT COUNT(*) AS total FROM audit_logs")).toBe(0);
    expect(await count("SELECT COUNT(*) AS total FROM number_sequences")).toBe(0);
  };

  it.each(["opt-origin", "opt-batch", "opt-skill-2", "opt-sector"])(
    "menolak %s yang sudah nonaktif di dalam batch, tanpa menyimpan apa pun",
    async (id) => {
      await env.DB.prepare("UPDATE master_options SET is_active = 0 WHERE id = ?").bind(id).run();
      await expect(
        repo.create(draft("c-1"), newAccount("user-1"), admin, AT),
      ).rejects.toBeInstanceOf(StaleVersionError);
      await nothingSaved();
    },
  );

  it("menolak pilihan dari kelompok lain di dalam batch", async () => {
    const wrong = { ...draft("c-1"), expertiseIds: ["opt-sector"], businessSectorIds: [] };
    await expect(repo.create(wrong, newAccount("user-1"), admin, AT)).rejects.toBeInstanceOf(
      StaleVersionError,
    );
    await nothingSaved();
  });

  it("use case menjawab dengan isian yang bermasalah, bukan pesan umum", async () => {
    // Pilihan dinonaktifkan tepat sesudah validasi pertama lolos.
    let checks = 0;
    const create = createCreateConsultant({
      consultants: {
        findAccountCandidate: (id) => repo.findAccountCandidate(id),
        loadReferences: async (selection) => {
          const references = await repo.loadReferences(selection);
          checks += 1;
          if (checks === 1)
            await env.DB.exec("UPDATE master_options SET is_active = 0 WHERE id = 'opt-batch'");
          return references;
        },
      },
      writer: repo,
      newId: () => (checks === 0 ? "c-1" : "user-1"),
      now: () => AT,
    });
    const actor: Actor = {
      ...admin,
      permissions: new Map([
        ["consultants.read", "all"],
        ["consultants.manage", "all"],
        ["consultants.private.read", "all"],
      ]),
    };
    const { id: _, isAvailable: __, ...input } = draft("c-1");
    const error = await create(actor, {
      ...input,
      expertiseIds: [...input.expertiseIds],
      businessSectorIds: [...input.businessSectorIds],
      serviceProvinceCodes: [...input.serviceProvinceCodes],
      name: "Nama Contoh",
      email: "user-1@contoh.test",
      phoneE164: "+6281200000001",
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ValidationError);
    expect(Object.keys((error as ValidationError).fields)).toEqual(["cohortOptionId"]);
    await nothingSaved();
  });
});

describe("referensi untuk validasi", () => {
  it("memuat kota, provinsi, dan pilihan termasuk yang nonaktif dalam satu batch", async () => {
    await addOption("opt-old", "expertise", false);
    const refs = await repo.loadReferences({
      cityCode: "3201",
      classOriginOptionId: "opt-origin",
      cohortOptionId: "opt-batch",
      expertiseIds: ["opt-skill-1", "opt-old", "tidak-ada"],
      businessSectorIds: [],
      serviceProvinceCodes: ["32", "99"],
    });
    expect(refs.cityCode).toBe("3201");
    expect([...refs.provinces]).toEqual(["32"]);
    expect(refs.options.get("opt-old")).toEqual({ set: "expertise", isActive: false });
    expect(refs.options.get("opt-origin")).toEqual({ set: "class_origin", isActive: true });
    expect(refs.options.has("tidak-ada")).toBe(false);

    const missing = await repo.loadReferences({
      cityCode: "9999",
      classOriginOptionId: "x",
      cohortOptionId: "x",
      expertiseIds: [],
      businessSectorIds: [],
      serviceProvinceCodes: ["32"],
    });
    expect(missing.cityCode).toBeNull();
  });

  it("tidak menemukan profil yang tidak ada", async () => {
    expect(await repo.findById("tidak-ada")).toBeNull();
    expect(await repo.findAccountCandidate("tidak-ada")).toBeNull();
  });
});
