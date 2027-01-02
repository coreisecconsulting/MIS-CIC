import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER, errorResponseSchema, sessionPageSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { hashToken } from "../src/modules/identity/application/tokens";
import { addUser, clearIdentity } from "./fixtures";

/**
 * Bukti sampai ke database, dengan sesi sungguhan dan bukan pelaku tiruan. A membuka layar, lalu B
 * masuk di tab lain. B sengaja punya izin yang sama atau lebih, supaya satu-satunya yang menahan
 * adalah ikatan pada pengguna.
 */
const app = createApp();
const TABLES = [
  "users",
  "user_roles",
  "consultants",
  "consultant_options",
  "consultant_service_areas",
  "number_sequences",
  "master_options",
  "sessions",
  "audit_logs",
];
/** Isi seluruh tabel yang bisa berubah, supaya perubahan sekecil apa pun ketahuan. */
const snapshot = async () =>
  Object.fromEntries(
    await Promise.all(
      TABLES.map(async (table) => [
        table,
        (await env.DB.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()).results,
      ]),
    ),
  );

async function signIn(userId: string, device = "") {
  const token = `sesi-${userId}${device}`;
  await env.DB.prepare(
    "INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(await hashToken(token), userId, Date.now(), Date.now(), Date.now() + 3_600_000)
    .run();
  return `__Host-cic_session=${token}`;
}
let cookies: Record<string, string>;
/** Sesi kedua milik pengguna yang masuk, seperti HP-nya. */
let otherSession: string;

/** `cookie`: yang masuk menurut server. `marker`: yang membuka layarnya. */
const send = (write: Write, cookie: string, marker: string | null) =>
  app.request(
    `/api/v1${write.path.replace(":sesi", otherSession)}`,
    {
      method: write.method,
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        Cookie: cookies[cookie] ?? "",
        ...(marker === null ? {} : { [EXPECTED_ACTOR_HEADER]: marker }),
      },
      body: JSON.stringify(write.body),
    },
    env,
  );

type Write = {
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body: object;
  /** Catatan yang wajib ada bila penulisannya sah, atas nama pengguna yang masuk. */
  audit: string[];
  /** Orang yang membuka layar dan yang masuk sesudahnya. Bawaan: dua Super Admin. */
  people?: [string, string];
};
const person = {
  name: "Rahasia Milik A",
  email: "rahasia-a@contoh.test",
  phoneE164: "+6200000000099",
  nickname: "Baru",
  gender: "male",
  cityCode: "3201",
  joinedOn: "2026-01-15",
};
const chosen = {
  classOriginOptionId: "o-asal",
  cohortOptionId: "o-angkatan",
  expertiseIds: ["o-ahli"],
  serviceProvinceCodes: ["32"],
};
const imported = {
  ...person,
  classOriginCode: "asal",
  cohortCode: "angkatan",
  expertiseCodes: ["ahli"],
  businessSectorCodes: [],
  serviceProvinceCodes: ["32"],
  currentActivity: null,
};
const WRITES: Record<string, Write> = {
  "membuat konsultan": {
    method: "POST",
    path: "/consultants",
    body: { ...person, ...chosen },
    audit: ["user.created", "consultant.created"],
  },
  "menautkan akun": {
    method: "POST",
    path: "/consultants/link",
    body: {
      userId: "bebas",
      userVersion: 1,
      nickname: "B",
      gender: "male",
      cityCode: "3201",
      joinedOn: "2026-01-15",
      ...chosen,
    },
    audit: ["consultant.linked"],
  },
  "mengubah konsultan": {
    method: "PATCH",
    path: "/consultants/c-a",
    body: { version: 1, nickname: "Diubah" },
    audit: ["consultant.updated"],
  },
  "mengarsipkan konsultan": {
    method: "POST",
    path: "/consultants/c-a/archive",
    body: { version: 1 },
    audit: ["consultant.archived"],
  },
  "memulihkan konsultan": {
    method: "POST",
    path: "/consultants/c-arsip/restore",
    body: { version: 1 },
    audit: ["consultant.restored"],
  },
  "mengimpor konsultan": {
    method: "POST",
    path: "/consultants/import",
    body: { dryRun: false, rows: [imported] },
    audit: ["user.created", "consultant.created", "consultant.imported"],
  },
  "mengekspor konsultan": {
    method: "POST",
    path: "/consultants/export",
    body: {},
    audit: ["consultant.exported"],
  },
  "mengubah profil sendiri": {
    method: "PATCH",
    path: "/me/consultant-profile",
    body: { version: 1, currentActivity: "Rahasia Milik A" },
    audit: ["consultant.updated"],
    people: ["kon-a", "kon-b"],
  },
  "mengubah ketersediaan sendiri": {
    method: "PUT",
    path: "/me/consultant-profile/availability",
    body: { version: 1, isAvailable: false },
    audit: ["consultant.updated"],
    people: ["kon-a", "kon-b"],
  },
  "menambah pengguna": {
    method: "POST",
    path: "/admin/users",
    body: { name: "Rahasia Milik A", email: "rahasia-a@contoh.test", roleIds: ["role-qa"] },
    audit: ["user.created"],
  },
  "mengubah peran pengguna": {
    method: "PATCH",
    path: "/admin/users/bebas",
    body: { name: "Bebas", roleIds: ["role-super-admin"], status: "active", version: 1 },
    audit: ["user.updated"],
  },
  "menambah pilihan": {
    method: "POST",
    path: "/admin/options",
    body: { set: "expertise", label: "Rahasia Milik A" },
    audit: ["master-option.created"],
  },
  "mengubah pilihan": {
    method: "PATCH",
    path: "/admin/options/o-ahli",
    body: { label: "Rahasia Milik A", version: 1 },
    audit: ["master-option.updated"],
  },
  "mengurutkan pilihan": {
    method: "POST",
    path: "/admin/options/o-ahli/move",
    body: { version: 1, direction: "down", neighbor: { id: "o-ahli-2", version: 1 } },
    audit: ["master-option.reordered"],
  },
  "mengakhiri satu sesi": {
    method: "DELETE",
    path: "/me/sessions/:sesi",
    body: {},
    audit: ["session.revoked"],
    people: ["kon-a", "kon-b"],
  },
  "keluar dari semua perangkat": {
    method: "DELETE",
    path: "/me/sessions",
    body: {},
    // Belum dicatat, dan belum dipakai layar mana pun (TD-12).
    audit: [],
    people: ["kon-a", "kon-b"],
  },
};

beforeEach(async () => {
  await clearIdentity();
  await env.DB.exec("DELETE FROM master_options");
  for (const id of ["admin-a", "admin-b"]) await addUser({ id, roles: ["role-super-admin"] });
  for (const id of ["kon-a", "kon-b", "arsip"]) await addUser({ id, roles: ["role-consultant"] });
  await addUser({ id: "bebas" });
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO master_options (id, set_key, code, label, sort_order, created_at, updated_at) VALUES
         ('o-asal', 'class_origin', 'asal', 'Asal', 1, 0, 0),
         ('o-angkatan', 'batch', 'angkatan', 'Angkatan', 1, 0, 0),
         ('o-ahli', 'expertise', 'ahli', 'Ahli', 1, 0, 0),
         ('o-ahli-2', 'expertise', 'ahli-2', 'Ahli 2', 2, 0, 0)`,
    ),
    ...[
      ["c-a", "CIC-K-9001", "kon-a", null],
      ["c-b", "CIC-K-9002", "kon-b", null],
      ["c-arsip", "CIC-K-9003", "arsip", 5],
    ].map((values) =>
      env.DB.prepare(
        `INSERT INTO consultants (id, code, user_id, archived_at, nickname, gender, city_code,
           class_origin_option_id, cohort_option_id, joined_on, is_available,
           availability_confirmed_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'N', 'male', '3201', 'o-asal', 'o-angkatan', '2026-01-01', 1, 0, 0, 0)`,
      ).bind(...values),
    ),
  ]);
  cookies = {};
  for (const id of ["admin-a", "admin-b", "kon-a", "kon-b"]) cookies[id] = await signIn(id);
  await signIn("kon-b", "-hp");
  const sessions = await app.request(
    "/api/v1/me/sessions",
    { headers: { Cookie: cookies["kon-b"] ?? "", [EXPECTED_ACTOR_HEADER]: "kon-b" } },
    env,
  );
  const { data } = sessionPageSchema.parse(await sessions.json());
  otherSession = data.find((session) => !session.current)?.id ?? "";
});

describe.each(Object.entries(WRITES))("%s", (_, write) => {
  const [opener, current] = write.people ?? ["admin-a", "admin-b"];

  it.each([
    ["menyebut pengguna yang membuka layar", opener],
    ["tanpa penanda", null],
    ["menyebut dua pengguna", `${opener}, ${current}`],
  ])("ditolak saat akunnya sudah berganti, %s: database tidak berubah", async (_name, marker) => {
    const before = await snapshot();
    const response = await send(write, current, marker);
    const text = await response.text();
    expect(response.status).toBe(409);
    expect(errorResponseSchema.parse(JSON.parse(text)).error.code).toBe("ACTOR_MISMATCH");
    expect(text).not.toMatch(/Rahasia|rahasia|contoh\.test|CIC-K/);
    expect(await snapshot()).toEqual(before);
  });

  it("penanda bukan bukti masuk: tanpa sesi tetap ditolak", async () => {
    const before = await snapshot();
    expect((await send(write, "tanpa-sesi", opener)).status).toBe(401);
    expect(await snapshot()).toEqual(before);
  });

  it("yang sah tersimpan dan dicatat atas nama pengguna yang masuk", async () => {
    const response = await send(write, current, current);
    expect(response.status, await response.clone().text()).toBeLessThan(300);
    const { results } = await env.DB.prepare(
      "SELECT action, actor_user_id AS actor FROM audit_logs ORDER BY id",
    ).all<{ action: string; actor: string }>();
    expect(results.map(({ action }) => action)).toEqual(write.audit);
    expect(results.filter(({ actor }) => actor !== current)).toEqual([]);
  });
});
