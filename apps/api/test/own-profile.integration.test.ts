import { env } from "cloudflare:workers";
import {
  EXPECTED_ACTOR_HEADER,
  errorResponseSchema,
  ownConsultantResponseSchema,
  type Permission,
  type Scope,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { type Actor, mergePermissions } from "../src/kernel/actor";
import { addUser, clearIdentity } from "./fixtures";

async function actorWith(userId: string, ...roles: string[]): Promise<Actor> {
  const grants = await Promise.all(
    roles.map((role) =>
      env.DB.prepare("SELECT permission_key, scope FROM role_permissions WHERE role_id = ?")
        .bind(role)
        .all<{ permission_key: Permission; scope: Scope }>(),
    ),
  );
  return {
    userId,
    name: userId,
    permissions: mergePermissions(
      grants.flatMap(({ results }) => results.map((row) => [row.permission_key, row.scope])),
    ),
  };
}
const PATH = "/api/v1/me/consultant-profile";
const send = (
  actor: Actor,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = { [EXPECTED_ACTOR_HEADER]: actor.userId },
) =>
  createApp({ resolveActor: async () => actor }).request(
    path,
    {
      method,
      headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin", ...headers },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
    env,
  );
const own = async (actor: Actor) => {
  const response = await send(actor, "GET", PATH);
  expect(response.status).toBe(200);
  return ownConsultantResponseSchema.parse(await response.json()).data;
};
const errorOf = async (response: Response) =>
  errorResponseSchema.parse(await response.json()).error;
const snapshot = async () =>
  JSON.stringify(
    (
      await env.DB.batch(
        ["consultants", "users", "user_roles", "consultant_service_areas", "audit_logs"].map(
          (table) => env.DB.prepare(`SELECT * FROM ${table} ORDER BY 1, 2`),
        ),
      )
    ).map((table) => table.results),
  );

let ana: Actor;
let budi: Actor;
beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  for (const id of ["ana", "budi", "tanpa-profil"])
    await addUser({ id, roles: ["role-consultant"] });
  await env.DB.batch([
    ...[
      ["o", "class_origin"],
      ["b", "batch"],
      ["e", "expertise"],
    ].map(([id, set]) =>
      env.DB.prepare(
        "INSERT INTO master_options (id, set_key, code, label, created_at, updated_at) VALUES (?1, ?2, ?1, ?1, 0, 0)",
      ).bind(id, set),
    ),
    ...["ana", "budi"].flatMap((user, index) => [
      env.DB.prepare("UPDATE users SET phone_e164 = ? WHERE id = ?").bind(
        `+628110000000${index}`,
        user,
      ),
      env.DB.prepare(
        `INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
           class_origin_option_id, cohort_option_id, joined_on, availability_confirmed_at,
           internal_notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'female', '3201', 'o', 'b', '2026-01-01', 5, ?, 0, 0)`,
      ).bind(`c-${user}`, `CIC-K-000${index + 1}`, user, user, `Catatan rahasia ${user}`),
      env.DB.prepare("INSERT INTO consultant_options VALUES (?, 'e')").bind(`c-${user}`),
      env.DB.prepare("INSERT INTO consultant_service_areas VALUES (?, '32')").bind(`c-${user}`),
    ]),
  ]);
  ana = await actorWith("ana", "role-consultant");
  budi = await actorWith("budi", "role-consultant");
});

describe("membaca profil sendiri", () => {
  it("memuat kontak sendiri, tanpa catatan internal atau status landing", async () => {
    const response = await send(ana, "GET", PATH);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    const text = await response.text();
    const { data } = ownConsultantResponseSchema.parse(JSON.parse(text));
    expect(data).toMatchObject({
      code: "CIC-K-0001",
      email: "ana@contoh.test",
      phoneE164: "+6281100000000",
      expertise: ["e"],
      serviceProvinces: ["Jawa Barat"],
      version: 1,
    });
    expect(text).not.toMatch(/rahasia|internalNotes|isHiddenOnLanding|budi/i);
  });

  it("setiap orang hanya mendapat profilnya, dan akun tanpa profil mendapat null", async () => {
    expect((await own(budi))?.code).toBe("CIC-K-0002");
    expect(await own(await actorWith("tanpa-profil", "role-consultant"))).toBeNull();
    // Cakupan `all` tidak membuka profil siapa pun lewat alamat ini.
    expect(await own(await actorWith("admin", "role-super-admin"))).toBeNull();
  });

  it("alamat pengelola tetap tertutup untuk Konsultan, juga untuk profilnya sendiri", async () => {
    const attempts = [
      ["GET", "/c-ana", undefined, 404],
      ["GET", "/c-budi", undefined, 404],
      ["PATCH", "/c-ana", { version: 1, nickname: "X" }, 403],
      ["POST", "/c-ana/archive", { version: 1 }, 403],
    ] as const;
    for (const [method, path, body, status] of attempts)
      expect((await send(ana, method, `/api/v1/consultants${path}`, body)).status).toBe(status);
  });
});

describe("mengubah profil sendiri", () => {
  it("menyimpan kolom yang diizinkan; WA lewat akun, dan milik orang lain tidak berubah", async () => {
    const other = JSON.stringify(await own(budi));
    const response = await send(ana, "PATCH", PATH, {
      version: 1,
      nickname: "Ani",
      cityCode: "3171",
      currentActivity: "Pendamping UMKM",
      phoneE164: "+62 811 0000 0009",
      personalMeetingUrl: "https://rapat.contoh.test/ani",
    });
    expect(response.status).toBe(200);
    expect(await own(ana)).toMatchObject({
      nickname: "Ani",
      provinceCode: "31",
      currentActivity: "Pendamping UMKM",
      phoneE164: "+6281100000009",
      personalMeetingUrl: "https://rapat.contoh.test/ani",
      // Wilayah tugas milik pengelola, jadi tidak ikut berpindah.
      serviceProvinceCodes: ["32"],
      version: 2,
    });
    expect(JSON.stringify(await own(budi))).toBe(other);
    const user = await env.DB.prepare(
      "SELECT phone_e164, status, version FROM users WHERE id = 'ana'",
    ).first();
    expect(user).toEqual({ phone_e164: "+6281100000009", status: "active", version: 2 });
    const notes = await env.DB.prepare(
      "SELECT internal_notes FROM consultants WHERE id = 'c-ana'",
    ).first();
    expect(notes).toEqual({ internal_notes: "Catatan rahasia ana" });
  });

  it("audit mencatat pelakunya dan nama kolom, tanpa nilai", async () => {
    await send(ana, "PATCH", PATH, { version: 1, phoneE164: "+6281100000009" });
    const { results } = await env.DB.prepare(
      "SELECT actor_user_id, action, entity_id, metadata_json FROM audit_logs",
    ).all();
    expect(results).toEqual([
      {
        actor_user_id: "ana",
        action: "consultant.updated",
        entity_id: "c-ana",
        metadata_json: '{"fields":["phoneE164"]}',
      },
    ]);
  });

  it.each([
    ["internalNotes", "x"],
    ["isHiddenOnLanding", false],
    ["name", "Nama Lain"],
    ["email", "lain@contoh.test"],
    ["code", "CIC-K-0009"],
    ["userId", "budi"],
    ["id", "c-budi"],
    ["cohortOptionId", "b"],
    ["expertiseIds", ["e"]],
    ["serviceProvinceCodes", ["31"]],
    ["isAvailable", false],
    ["phoneE164", "+6281100000001"],
    ["phoneE164", "0811"],
    ["cityCode", "9999"],
  ])("menolak %s = %j tanpa mengubah apa pun", async (field, value) => {
    const before = await snapshot();
    const response = await send(ana, "PATCH", PATH, {
      version: 1,
      nickname: "Ani",
      [field]: value,
    });
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.fields).toHaveProperty(field);
    expect(JSON.stringify(error)).not.toContain("budi");
    expect(await snapshot()).toBe(before);
  });
});

describe("ketersediaan sendiri", () => {
  it("menyimpan pilihan, waktu konfirmasi, dan audit", async () => {
    const response = await send(ana, "PUT", `${PATH}/availability`, {
      version: 1,
      isAvailable: false,
    });
    expect(response.status).toBe(200);
    expect(await own(ana)).toMatchObject({ isAvailable: false, version: 2 });
    const row = await env.DB.prepare(
      "SELECT availability_confirmed_at AS at FROM consultants WHERE id = 'c-ana'",
    ).first<{ at: number }>();
    expect(row?.at).toBeGreaterThan(5);
    const log = await env.DB.prepare("SELECT metadata_json FROM audit_logs").first();
    expect(log).toEqual({ metadata_json: '{"fields":["isAvailable"],"isAvailable":false}' });
  });

  it("menolak kolom tambahan", async () => {
    const body = { version: 1, isAvailable: false, internalNotes: "x" };
    expect((await send(ana, "PUT", `${PATH}/availability`, body)).status).toBe(400);
  });
});

describe("semua penulisan", () => {
  const writes = [
    ["PATCH", PATH, { version: 1, nickname: "Ani" }],
    ["PUT", `${PATH}/availability`, { version: 1, isAvailable: false }],
  ] as const;

  it.each(writes)("%s %s: versi usang 409, terarsip 422", async (method, path, body) => {
    const stale = await send(ana, method, path, { ...body, version: 9 });
    expect([stale.status, (await errorOf(stale)).code]).toEqual([409, "STALE_VERSION"]);
    await env.DB.exec("UPDATE consultants SET archived_at = 1");
    const before = await snapshot();
    expect((await send(ana, method, path, body)).status).toBe(422);
    expect(await snapshot()).toBe(before);
    // Profil terarsip tetap bisa dilihat pemiliknya.
    expect((await own(ana))?.archivedAt).not.toBeNull();
  });

  it.each(writes)("%s %s: bukan pengguna yang membuka layarnya", async (method, path, body) => {
    const before = await snapshot();
    for (const headers of [{ [EXPECTED_ACTOR_HEADER]: "budi" }, {}] as Record<string, string>[]) {
      const response = await send(ana, method, path, body, headers);
      expect([response.status, (await errorOf(response)).code]).toEqual([409, "ACTOR_MISMATCH"]);
    }
    expect(await snapshot()).toBe(before);
  });

  it.each(writes)(
    "%s %s: header tidak memberi akses ke profil orang lain",
    async (method, path, body) => {
      // Sesi Budi dengan header Budi hanya menyentuh profil Budi, apa pun yang ditulis di layar.
      const before = JSON.stringify(await own(ana));
      expect((await send(budi, method, path, body)).status).toBe(200);
      expect(JSON.stringify(await own(ana))).toBe(before);
    },
  );

  it.each(writes)(
    "%s %s: akun tanpa profil 404, peran tanpa izin kelola 403",
    async (method, path, body) => {
      const none = await actorWith("tanpa-profil", "role-consultant");
      expect((await send(none, method, path, body)).status).toBe(404);
      for (const role of ["role-qa", "role-marketing", "role-management"])
        expect((await send(await actorWith("ana", role), method, path, body)).status).toBe(403);
    },
  );

  it("dua perubahan bersamaan: hanya satu yang tersimpan", async () => {
    const responses = await Promise.all(
      writes.map(([method, path, body]) => send(ana, method, path, body)),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await own(ana)).toMatchObject({ version: 2 });
  });

  it("sesi lintas situs tetap ditolak", async () => {
    const response = await send(ana, "PATCH", PATH, writes[0][2], {
      [EXPECTED_ACTOR_HEADER]: "ana",
      "Sec-Fetch-Site": "cross-site",
    });
    expect(response.status).toBe(403);
  });
});

it("/me mengirim cakupan terluas untuk setiap izin", async () => {
  const both = await actorWith("ana", "role-consultant", "role-qa");
  const body = await (await send(both, "GET", "/api/v1/me")).json<{
    data: { scopes: Record<string, string> };
  }>();
  expect(body.data.scopes).toEqual({
    "consultants.read": "all",
    "consultants.manage": "own",
    // Hak QA atas klien sejak migration 0007 (PHASE_4_PLAN 2B).
    "clients.read": "all",
    "clients.staffing.read": "all",
    "clients.operations.read": "all",
  });
});
